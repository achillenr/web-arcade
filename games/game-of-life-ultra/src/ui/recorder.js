/**
 * Canvas Video Recorder using MediaRecorder API
 * Records gameplay in HD WebM format with audio integration.
 */

export class CanvasRecorder {
  constructor() {
    this.mediaRecorder = null;
    this.recordedChunks = [];
    this.isRecording = false;
    this.startTime = 0;
    this.timerInterval = null;
    this.onTimerUpdate = null;
  }

  isSupported() {
    return typeof MediaRecorder !== 'undefined';
  }

  start(canvas, audioDestinationNode = null) {
    if (this.isRecording) return false;
    this.recordedChunks = [];

    // Capture 60 FPS stream from the canvas
    const stream = canvas.captureStream ? canvas.captureStream(60) : canvas.mozCaptureStream(60);

    // If audio is available, mix in audio track
    if (audioDestinationNode && audioDestinationNode.stream) {
      const audioTracks = audioDestinationNode.stream.getAudioTracks();
      if (audioTracks.length > 0) {
        stream.addTrack(audioTracks[0]);
      }
    }

    // Supported mime type detection
    const mimeTypes = [
      'video/webm;codecs=vp9',
      'video/webm;codecs=vp8',
      'video/webm'
    ];
    let selectedMime = mimeTypes.find(type => MediaRecorder.isTypeSupported(type)) || 'video/webm';

    try {
      this.mediaRecorder = new MediaRecorder(stream, {
        mimeType: selectedMime,
        videoBitsPerSecond: 6000000 // 6 Mbps HD quality
      });
    } catch (e) {
      console.warn('Fallback to default MediaRecorder config:', e);
      this.mediaRecorder = new MediaRecorder(stream);
    }

    this.mediaRecorder.ondataavailable = (event) => {
      if (event.data && event.data.size > 0) {
        this.recordedChunks.push(event.data);
      }
    };

    this.mediaRecorder.start(100); // chunk every 100ms
    this.isRecording = true;
    this.startTime = performance.now();

    if (this.onTimerUpdate) {
      this.timerInterval = setInterval(() => {
        const elapsed = Math.floor((performance.now() - this.startTime) / 1000);
        this.onTimerUpdate(elapsed);
      }, 500);
    }

    return true;
  }

  stop() {
    return new Promise((resolve, reject) => {
      if (!this.isRecording || !this.mediaRecorder) {
        return reject(new Error('Not currently recording'));
      }

      if (this.timerInterval) {
        clearInterval(this.timerInterval);
        this.timerInterval = null;
      }

      this.mediaRecorder.onstop = () => {
        this.isRecording = false;
        const blob = new Blob(this.recordedChunks, { type: 'video/webm' });
        const videoUrl = URL.createObjectURL(blob);
        const duration = Math.round((performance.now() - this.startTime) / 1000);
        resolve({ blob, videoUrl, duration });
      };

      this.mediaRecorder.stop();
    });
  }

  downloadVideo(blob, filename = 'game-of-life-ultra.webm') {
    const a = document.createElement('a');
    a.style.display = 'none';
    a.href = URL.createObjectURL(blob);
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    setTimeout(() => {
      document.body.removeChild(a);
      window.URL.revokeObjectURL(a.href);
    }, 200);
  }
}
