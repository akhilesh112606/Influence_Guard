# backend/main.py
import os
import re
import traceback
from typing import Optional
from fastapi import FastAPI, HTTPException
from pydantic import BaseModel
from fastapi.middleware.cors import CORSMiddleware
from dotenv import load_dotenv
from openai import OpenAI

# Load environment variables
load_dotenv()
OPENAI_API_KEY = os.getenv("OPENAI_API_KEY")
openai_client = None
if OPENAI_API_KEY:
    openai_client = OpenAI(api_key=OPENAI_API_KEY)

# ---- Enhanced claim detection logic (exact copy from Flask app) ----
# Expanded and categorized claim keywords
GUARANTEE_KEYWORDS = [
    "guarantee", "guaranteed", "guarantees", "guaranteeing",
    "sure thing", "certain", "definitely", "absolutely", "100% sure",
    "no doubt", "without fail", "promise", "promised", "promises"
]

RISK_KEYWORDS = [
    "no risk", "risk-free", "risk free", "zero risk", "riskless",
    "safe investment", "safe bet", "can't lose", "cannot lose",
    "foolproof", "fail-safe", "failsafe", "bulletproof"
]

RETURN_KEYWORDS = [
    "get rich", "become rich", "make money fast", "quick money",
    "easy money", "instant wealth", "overnight success",
    "double your money", "triple your money", "multiply your money",
    "10x", "100x", r"\d+x your money", r"\d+x returns",
    "massive returns", "huge profits", "enormous gains",
    "unprecedented returns", "record-breaking profits"
]

URGENCY_KEYWORDS = [
    "limited time", "act now", "hurry", "don't miss out",
    "last chance", "expires soon", "only today", "this week only",
    "while supplies last", "few spots left", "closing soon",
    "urgent", "immediate", "now or never"
]

EXCLUSIVITY_KEYWORDS = [
    "secret", "insider", "exclusive", "private", "hidden",
    "undiscovered", "unknown method", "loophole", "hack",
    "system", "formula", "blueprint", "strategy only I know"
]

TESTIMONIAL_KEYWORDS = [
    "everyone is making", "my students made", "clients earned",
    "people are getting", "users received", "members gained",
    "followers achieved", "customers obtained"
]

# Negation words that change the meaning
NEGATION_WORDS = [
    "not", "no", "never", "without", "don't", "doesn't", "won't", "can't",
    "cannot", "isn't", "aren't", "wasn't", "weren't", "hasn't", "haven't",
    "hadn't", "shouldn't", "wouldn't", "couldn't", "mustn't", "needn't",
    "barely", "hardly", "scarcely", "seldom", "rarely", "unlikely",
    "impossible", "zero", "none", "nothing"
]

# All claim keywords combined
CLAIM_KEYWORDS = (GUARANTEE_KEYWORDS + RISK_KEYWORDS + RETURN_KEYWORDS + 
                 URGENCY_KEYWORDS + EXCLUSIVITY_KEYWORDS + TESTIMONIAL_KEYWORDS)

def split_sentences(text: str):
    sents = re.split(r'(?<=[.!?])\s+', text.strip())
    return [s.strip() for s in sents if s.strip()]

def is_claim_sentence(sent: str):
    """Check if sentence contains financial claims, considering context and negations"""
    # Check for numeric claims (percentages, multipliers)
    if re.search(r'\d+(\.\d+)?\s*%|\d+(\.\d+)?\s*x', sent, re.I):
        return True
    
    # Check for claim keywords
    for k in CLAIM_KEYWORDS:
        if re.search(k, sent, re.I):
            return True
    
    # Check for time-based claims
    if re.search(r"in \d+ (day|days|week|weeks|month|months|year|years)", sent, re.I):
        return True
    
    return False

def extract_numeric_claim(sent: str):
    """Extract percentage, multiplier, and timeframe claims from text"""
    # Extract percentage claims
    pct = None
    m_pct = re.search(r'(\d+(\.\d+)?)\s*%', sent)
    if m_pct:
        pct = float(m_pct.group(1))
    
    # Extract multiplier claims (x, times, fold)
    mult = None
    mult_patterns = [
        r'(\d+(\.\d+)?)\s*x\b',
        r'(\d+(\.\d+)?)\s*times',
        r'(\d+(\.\d+)?)\s*fold'
    ]
    for pattern in mult_patterns:
        m_mult = re.search(pattern, sent, re.I)
        if m_mult:
            mult = float(m_mult.group(1))
            break
    
    # Extract timeframe claims
    timeframe = None
    time_patterns = [
        r'in\s+(\d+)\s+(day|days|week|weeks|month|months|year|years)',
        r'within\s+(\d+)\s+(day|days|week|weeks|month|months|year|years)',
        r'after\s+(\d+)\s+(day|days|week|weeks|month|months|year|years)',
        r'(\d+)\s+(day|days|week|weeks|month|months|year|years?)\s+(or less|only)'
    ]
    
    for pattern in time_patterns:
        m_time = re.search(pattern, sent, re.I)
        if m_time:
            timeframe = (int(m_time.group(1)), m_time.group(2).lower())
            break
    
    return pct, mult, timeframe

def has_negation_context(sent: str, keyword_match):
    """Check if the keyword appears in a negated context"""
    # Get the position of the keyword match
    match_start = keyword_match.start()
    
    # Look for negation words in the 5 words before the keyword
    words_before = sent[:match_start].split()[-5:]
    
    # Check if any negation word appears before the keyword
    for neg_word in NEGATION_WORDS:
        if any(neg_word.lower() in word.lower() for word in words_before):
            return True
    
    # Also check for negation patterns like "is not guaranteed"
    context_window = sent[max(0, match_start-50):match_start+50]
    negation_patterns = [
        r'\b(is|are|was|were)\s+(not|never)\s+',
        r'\b(don\'t|doesn\'t|won\'t|can\'t|cannot)\s+',
        r'\b(no|zero|without)\s+',
        r'\b(not|never)\s+'
    ]
    
    for pattern in negation_patterns:
        if re.search(pattern, context_window, re.I):
            return True
    
    return False

def rule_classify(sent: str):
    """Classify sentence based on rules, considering context and negations"""
    sent_lower = sent.lower()
    
    # Check for guarantee language with negation handling
    guarantee_patterns = [
        (r'\b(guarantee|guaranteed|guarantees)\b', GUARANTEE_KEYWORDS),
        (r'\b(no risk|risk-free|risk free|zero risk)\b', RISK_KEYWORDS),
        (r'\b(sure to|certain to|definitely will)\b', GUARANTEE_KEYWORDS)
    ]
    
    for pattern, keyword_list in guarantee_patterns:
        match = re.search(pattern, sent, re.I)
        if match:
            # Check for negation context
            if has_negation_context(sent, match):
                return {"label": "Safe", "reason": "Disclaimer language detected (e.g., 'not guaranteed')", "score": 0.2}
            else:
                return {"label": "Misleading", "reason": "Absolute guarantee/no-risk language detected", "score": 0.95}
    
    # Extract numeric claims
    pct, mult, timeframe = extract_numeric_claim(sent)
    
    # Check for high percentage claims
    if pct:
        # Check for negation around percentage claims
        pct_match = re.search(r'(\d+(\.\d+)?)\s*%', sent)
        if pct_match and has_negation_context(sent, pct_match):
            return {"label": "Safe", "reason": f"Percentage mentioned in negative/disclaimer context ({pct}%)", "score": 0.2}
        
        if pct >= 100 and timeframe and timeframe[0] <= 30:
            return {"label": "Misleading", "reason": f"Unrealistic return claim ({pct}%) in short timeframe ({timeframe[0]} {timeframe[1]})", "score": 0.9}
        elif pct >= 50:
            return {"label": "Risky", "reason": f"High return claim ({pct}%)", "score": 0.7}
        elif pct >= 20:
            return {"label": "Risky", "reason": f"Significant return claim ({pct}%)", "score": 0.5}
    
    # Check for multiplier claims
    if mult:
        mult_match = re.search(r'(\d+(\.\d+)?)\s*x', sent, re.I)
        if mult_match and has_negation_context(sent, mult_match):
            return {"label": "Safe", "reason": f"Multiplier mentioned in negative/disclaimer context ({mult}x)", "score": 0.2}
        
        if mult >= 10 and timeframe and timeframe[0] <= 30:
            return {"label": "Misleading", "reason": f"Unrealistic multiplier claim ({mult}x) in short timeframe", "score": 0.95}
        elif mult >= 5:
            return {"label": "Risky", "reason": f"High multiplier claim ({mult}x)", "score": 0.8}
        elif mult >= 2:
            return {"label": "Risky", "reason": f"Multiplier claim ({mult}x)", "score": 0.6}
    
    # Check for urgency tactics
    urgency_match = re.search('|'.join(URGENCY_KEYWORDS), sent, re.I)
    if urgency_match and not has_negation_context(sent, urgency_match):
        return {"label": "Risky", "reason": "Urgency/pressure tactics detected", "score": 0.6}
    
    # Check for exclusivity claims
    exclusivity_match = re.search('|'.join(EXCLUSIVITY_KEYWORDS), sent, re.I)
    if exclusivity_match and not has_negation_context(sent, exclusivity_match):
        return {"label": "Risky", "reason": "Exclusivity/secret method claims detected", "score": 0.7}
    
    # Check for get-rich-quick language
    get_rich_patterns = ['get rich', 'become rich', 'make money fast', 'quick money', 'easy money']
    for pattern in get_rich_patterns:
        match = re.search(pattern, sent, re.I)
        if match and not has_negation_context(sent, match):
            return {"label": "Misleading", "reason": "Get-rich-quick language detected", "score": 0.85}
    
    # Check for testimonial/social proof claims
    testimonial_match = re.search('|'.join(TESTIMONIAL_KEYWORDS), sent, re.I)
    if testimonial_match and not has_negation_context(sent, testimonial_match):
        # Look for associated numbers
        if re.search(r'\$\d+|\d+%|\d+x', sent, re.I):
            return {"label": "Risky", "reason": "Testimonial claims with specific numbers detected", "score": 0.6}
    
    # Check for question patterns (like "is it worthy?")
    question_patterns = [
        r'\b(is it|are they|would it be)\s+(worth|worthy|good|profitable)\b',
        r'\bshould i\b',
        r'\bhow (much|good|profitable)\b',
        r'\bwhat (about|if)\b'
    ]
    
    for pattern in question_patterns:
        if re.search(pattern, sent, re.I):
            return {"label": "Safe", "reason": "Appears to be a question or seeking advice", "score": 0.1}
    
    # Check for educational/informational content
    educational_patterns = [
        r'\b(teaching|course|learn|education|training|tutorial)\b',
        r'\b(how to|guide|instruction|method|technique)\b'
    ]
    
    for pattern in educational_patterns:
        if re.search(pattern, sent, re.I):
            # Only flag if combined with aggressive claims
            if not any(re.search(risky_pattern, sent, re.I) for risky_pattern in 
                      ['guarantee', 'no risk', 'get rich', r'\d+%', r'\d+x']):
                return {"label": "Safe", "reason": "Educational content without aggressive claims", "score": 0.1}
    
    # Default case - no clear risky indicators found
    return {"label": "Safe", "reason": "No clear risky financial claims detected", "score": 0.2}

def get_llm_analysis(text: str):
    """Get LLM analysis using OpenAI API"""
    if not openai_client:
        return {
            "label": "Unable to analyze",
            "reason": "OpenAI API key not configured",
            "score": 0.0,
            "confidence": "low"
        }

    try:
        prompt = f"""
        Analyze the following financial claim for potential misleading or risky content. 
        Consider factors like unrealistic returns, guaranteed profits, pressure tactics, and lack of risk disclosure.
        
        Text to analyze: "{text}"
        
        IMPORTANT GUIDELINES:
        1. Only classify as "Misleading" if there are clear red flags like guaranteed returns, unrealistic promises, or pressure tactics
        2. Only classify as "Risky" if there are specific warning signs but not outright misleading content
        3. If the text lacks sufficient information to determine risk (like simple questions, basic statements, or educational content), classify as "Safe" and mention "Insufficient information to determine risk"
        4. Be conservative - when in doubt, lean towards "Safe" rather than being overly cautious
        
        Provide your analysis in the following format:
        - Classification: [Safe/Risky/Misleading]
        - Confidence: [High/Medium/Low]
        - Score: [0.0-1.0 where 1.0 is most risky]
        - Reasoning: [Brief explanation of your analysis]
        
        Be objective and only flag content that has clear financial risk indicators.
        """

        response = openai_client.chat.completions.create(
            model="gpt-3.5-turbo",
            messages=[
                {"role": "system", "content": "You are a conservative financial claim analyzer. Only flag content as risky or misleading when there are clear, specific warning signs. When information is insufficient or unclear, always classify as Safe and mention the need for more information. Be helpful but not overly cautious."},
                {"role": "user", "content": prompt}
            ],
            max_tokens=300,
            temperature=0.1
        )

        llm_response = response.choices[0].message.content.strip()

        # Parse the LLM response (simple parsing)
        lines = llm_response.split('\n')
        classification = "Safe"  # Default to Safe
        confidence = "medium"
        score = 0.2  # Lower default score (safer)
        reasoning = "LLM analysis completed"

        for line in lines:
            line = line.strip()
            if line.startswith('- Classification:'):
                classification = line.split(':')[1].strip()
            elif line.startswith('- Confidence:'):
                confidence = line.split(':')[1].strip().lower()
            elif line.startswith('- Score:'):
                try:
                    score = float(line.split(':')[1].strip())
                except:
                    score = 0.2  # Default to safer score
            elif line.startswith('- Reasoning:'):
                reasoning = line.split(':', 1)[1].strip()

        # Additional check: if reasoning mentions insufficient information, ensure it's marked as Safe
        if any(phrase in reasoning.lower() for phrase in [
            "insufficient information", "not enough information", "lacks details", 
            "more information needed", "unclear", "ambiguous", "simple question",
            "basic statement", "educational content"
        ]):
            classification = "Safe"
            score = min(score, 0.3)  # Cap the score at 0.3 for insufficient info
            if "insufficient information" not in reasoning.lower():
                reasoning = f"Insufficient information to determine risk. {reasoning}"

        # Ensure scores are reasonable for each classification
        if classification.lower() == "safe" and score > 0.4:
            score = 0.3  # Cap safe scores
        elif classification.lower() == "risky" and score < 0.4:
            score = 0.6  # Minimum score for risky
        elif classification.lower() == "misleading" and score < 0.7:
            score = 0.8  # Minimum score for misleading

        return {
            "label": classification,
            "reason": reasoning,
            "score": score,
            "confidence": confidence,
            "raw_response": llm_response
        }

    except Exception as e:
        return {
            "label": "Analysis Error",
            "reason": f"LLM analysis failed: {str(e)}",
            "score": 0.0,
            "confidence": "low"
        }

# ---- FastAPI app ----
app = FastAPI(title="InfluenceGuard Local API")

# Allow extension/webpages to call this (only for localhost in dev).
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# CORS middleware is already added above, removing duplicate

class AnalyzeRequest(BaseModel):
    text: str
    source: Optional[str] = None  # e.g. "youtube", "instagram", etc.
    video_url: Optional[str] = None

# Response models now handled as dictionaries to match Flask app structure

@app.post("/analyze")
def analyze(req: AnalyzeRequest):
    try:
        text = (req.text or "").strip()
        if not text:
            raise HTTPException(status_code=400, detail="No text provided")

        # Split into sentences and analyze each one
        sentences = split_sentences(text)
        results = []
        
        # Analyze the full text with LLM (for overall assessment)
        llm_analysis = get_llm_analysis(text)
        
        # Analyze each sentence with rules
        for sent in sentences:
            rule_analysis = rule_classify(sent)
            sentence_llm_analysis = llm_analysis if len(sentences) == 1 else get_llm_analysis(sent)
            
            # Combine both analyses - Give preference to AI (LLM) Response
            combined_analysis = {
                "label": sentence_llm_analysis["label"],  # Default to LLM-based
                "reason": f"AI Analysis: {sentence_llm_analysis['reason']}",
                "score": sentence_llm_analysis["score"]
            }
            
            # Only fall back to rule-based if LLM analysis failed or has error
            if sentence_llm_analysis["label"] == "Analysis Error" or sentence_llm_analysis["label"] == "Unable to analyze":
                combined_analysis = {
                    "label": rule_analysis["label"],
                    "reason": f"Rule-based (AI unavailable): {rule_analysis['reason']}",
                    "score": rule_analysis["score"]
                }
            # If LLM says Safe but rules detect risk, show both perspectives but prefer LLM
            elif sentence_llm_analysis["label"] == "Safe" and rule_analysis["score"] > 0.6:
                combined_analysis = {
                    "label": sentence_llm_analysis["label"],
                    "reason": f"AI Analysis: {sentence_llm_analysis['reason']} (Note: Rule-based detected: {rule_analysis['reason']})",
                    "score": sentence_llm_analysis["score"]
                }
            
            result = {
                "sentence": sent,
                "rule_based": rule_analysis,
                "llm_based": sentence_llm_analysis,
                "combined_classification": combined_analysis
            }
            
            # For display compatibility, also include the classification at the top level
            result["classification"] = result["combined_classification"]
            
            results.append(result)
        
        return {
            "success": True, 
            "results": results,
            "overall_llm_analysis": llm_analysis,
            "has_openai": openai_client is not None,
            "text": text,
            "source": req.source,
            "video_url": req.video_url
        }
    except Exception as e:
        traceback.print_exc()
        raise HTTPException(status_code=500, detail=str(e))

@app.get("/health")
def health():
    return {"status":"ok"}
