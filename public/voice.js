const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
export const supported = Boolean(Recognition) && window.isSecureContext;

export function listen(language, { onStatus, onText, onSpeak, onDone }) {
  if (!supported) {
    onStatus('Speech recognition is unavailable here. Use text or try Chrome on localhost or HTTPS.');
    onDone();
    return null;
  }

  const recognition = new Recognition();
  recognition.lang = language;
  recognition.interimResults = true;
  recognition.continuous = true;
  let failure = '';
  let heard = false;
  recognition.onstart = () => {
    onStatus('Listening… Speak naturally, then stop.');
    onSpeak();
  };
  recognition.onresult = event => {
    let finalText = '';
    let provisionalText = '';
    for (const result of event.results) {
      if (result.isFinal) finalText += ' ' + result[0].transcript;
      else provisionalText += ' ' + result[0].transcript;
    }
    heard ||= Boolean(finalText.trim());
    onText(finalText.trim().slice(0, 2000), provisionalText.trim());
  };
  recognition.onerror = ({ error }) => {
    failure = ({
      'not-allowed': 'Microphone access was denied. Allow it in your browser or use text.',
      'service-not-allowed': 'The browser speech service is unavailable. You can use text.',
      'audio-capture': 'No microphone was detected. Check your device or use text.',
      'network': 'The browser speech service could not connect. If you’re in an embedded preview, open this address in Google Chrome and retry. You can also type your report.',
      'no-speech': 'No speech was detected. Try again or use text.',
      'language-not-supported': 'The service does not support this language here. You can use text.',
      'aborted': 'Recording cancelled.'
    })[error] || 'Recognition failed. Try again or use text.';
    onStatus(failure);
  };
  recognition.onend = () => {
    onStatus(failure || (heard ? 'Recording ended. Review what we heard.' : 'No transcript was received. Try again or use text.'));
    onDone();
  };
  try {
    recognition.start();
    return recognition;
  } catch {
    onStatus('Could not start the microphone. Try again or use text.');
    onDone();
    return null;
  }
}
