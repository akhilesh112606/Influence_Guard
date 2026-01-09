# InfluenceGuard Watcher

## Overview

**InfluenceGuard Watcher** is a browser extension and AI-powered backend system designed to protect users from misleading investment claims and financial misinformation in online videos. The tool detects suspicious financial claims in real-time video captions across YouTube, Twitter, and Instagram, flagging potentially fraudulent or misleading language patterns.

## Features

- **Real-Time Claim Detection**: Analyzes video captions in real-time to identify misleading investment claims
- **Multi-Platform Support**: Works across YouTube, Twitter, and Instagram
- **AI-Powered Analysis**: Uses OpenAI's language models to understand context and identify fraudulent patterns
- **Audio Capture**: Integrates with Whisper for audio transcription and analysis
- **Visual Alerts**: Displays overlay warnings on videos containing suspicious claims
- **Browser Extension**: Seamless integration as a Chrome/Edge extension

## Detected Fraud Patterns

The system identifies multiple categories of suspicious claims:

- **Guarantee Keywords**: "guarantee", "sure thing", "promise", "100% sure"
- **Risk Reduction Claims**: "risk-free", "safe investment", "can't lose"
- **Return Promises**: "get rich", "make money fast", "10x returns", "quick money"
- **Urgency Tactics**: "limited time", "act now", "last chance", "expires soon"
- **Exclusivity Tactics**: "secret", "insider", "exclusive", "hidden"

## Project Structure

```
InfluenceGuard/
├── backend/                      # FastAPI backend server
│   ├── main.py                  # Core API and claim detection logic
│   ├── requirements.txt          # Python dependencies
│   └── __pycache__/             # Compiled Python files
├── extension/                    # Chrome/Edge browser extension
│   ├── manifest.json            # Extension manifest
│   ├── background.js            # Service worker
│   ├── content_script.js        # Content script for DOM interaction
│   ├── popup.html               # Extension popup UI
│   ├── popup.js                 # Popup functionality
│   └── icons/                   # Extension icons
├── whisper_audio_capture/       # Audio processing module
│   └── recorder.py              # Audio recording and transcription
├── test_page.html               # Test page for development
└── readme.md                    # This file
```

## Technology Stack

### Backend
- **Framework**: FastAPI
- **Language**: Python 3.x
- **AI/NLP**: OpenAI API (GPT models)
- **Audio Processing**: OpenAI Whisper
- **Dependencies**:
  - fastapi
  - uvicorn
  - pydantic
  - python-dotenv
  - openai
  - whisper
  - torch

### Frontend
- **Extension**: Manifest V3
- **Languages**: JavaScript, HTML, CSS
- **Target Platforms**: Chrome, Edge browsers

## Installation

### Prerequisites
- Python 3.8+
- Node.js/npm (optional, for extension development)
- Chrome or Edge browser
- OpenAI API key

### Backend Setup

1. Navigate to the backend directory:
```bash
cd backend
```

2. Install Python dependencies:
```bash
pip install -r requirements.txt
```

3. Create a `.env` file with your OpenAI API key:
```
OPENAI_API_KEY=your_api_key_here
```

4. Start the FastAPI server:
```bash
uvicorn main:app --reload --host 0.0.0.0 --port 8000
```

The backend will be available at `http://localhost:8000`

### Browser Extension Setup

1. Open your Chrome/Edge browser
2. Go to `chrome://extensions/` (Chrome) or `edge://extensions/` (Edge)
3. Enable "Developer mode" (toggle in top right)
4. Click "Load unpacked"
5. Navigate to and select the `extension/` folder
6. The InfluenceGuard extension should now appear in your extension list

## Usage

### For Users

1. **Install the Extension**: Follow the installation steps above
2. **Enable on Videos**: The extension automatically activates on YouTube
3. **View Warnings**: When misleading investment claims are detected, visual overlays appear on the video
4. **Report Claims**: (Optional) Report false positives or missed claims

### For Developers

#### Running the Backend
```bash
cd backend
uvicorn main:app --reload
```

#### Testing the Extension
1. Load the extension in developer mode (see installation)
2. Open a YouTube video with captions
3. Check the browser console for detection logs
4. Verify that the backend is running and accessible

#### Testing Local Server
The extension is configured to communicate with:
- `http://localhost:8000` (development)
- `http://127.0.0.1:8000` (local testing)

## API Endpoints

### Main Claim Detection Endpoint
```
POST /api/analyze
Content-Type: application/json

{
  "text": "Text to analyze for misleading claims"
}
```

**Response**:
```json
{
  "is_misleading": true/false,
  "confidence": 0.0-1.0,
  "detected_patterns": ["pattern1", "pattern2"],
  "explanation": "Detailed explanation of detected patterns"
}
```

## Environment Variables

Create a `.env` file in the `backend/` directory:

```
OPENAI_API_KEY=your_openai_api_key_here
```

## Security & Privacy

- The extension runs locally and only sends video captions to the backend
- Audio transcription is performed server-side using Whisper
- No personal data is collected or stored
- All API communications use HTTPS (in production)

## Known Limitations

- Currently focuses on English-language content
- YouTube requires captions to be enabled on videos
- Requires active backend server for full functionality
- Audio transcription may require GPU for optimal performance

## Future Enhancements

- [ ] Multi-language support
- [ ] Automatic reporting to regulatory bodies
- [ ] User feedback learning system
- [ ] Mobile app version
- [ ] Advanced video analysis (visual + audio)
- [ ] Community voting on flagged claims
- [ ] Integration with fact-checking databases

## Contributing

To contribute to InfluenceGuard:

1. Fork the repository
2. Create a feature branch (`git checkout -b feature/improvement`)
3. Make your changes
4. Test thoroughly
5. Submit a pull request

## License

[Add your license information here]

## Support

For issues, questions, or suggestions:
- Open an issue on GitHub
- Contact the development team
- Check the documentation

## Disclaimer

InfluenceGuard is an AI-assisted tool and may not catch all misleading claims. Always conduct your own research before making investment decisions. This tool is for informational purposes only and does not constitute financial advice.

---

**Version**: 0.1  
**Last Updated**: January 2026  
**Status**: In Development# Influence_Guard
# Influence_Guard
