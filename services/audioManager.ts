/**
 * Singleton service to manage AudioContext and Analysis.
 * Browsers require a user interaction to resume AudioContext.
 */
class AudioManager {
  private audioCtx: AudioContext | null = null;
  private analyser: AnalyserNode | null = null;
  private gainNode: GainNode | null = null;
  private audioQueue: AudioBuffer[] = [];
  private isPlaying: boolean = false;
  
  // Configuration for energy analysis
  public readonly fftSize = 2048;
  public readonly dataArray: Uint8Array;

  constructor() {
    this.dataArray = new Uint8Array(this.fftSize);
  }

  /**
   * Initialize the AudioContext. Must be called after user interaction.
   */
  public async init() {
    if (!this.audioCtx) {
      this.audioCtx = new (window.AudioContext || (window as any).webkitAudioContext)();
      this.analyser = this.audioCtx.createAnalyser();
      this.analyser.fftSize = this.fftSize;
      
      this.gainNode = this.audioCtx.createGain();
      this.gainNode.gain.value = 1.0; // Master volume

      // Connect graph: Source (connected later) -> Analyser -> Gain -> Destination
      this.analyser.connect(this.gainNode);
      this.gainNode.connect(this.audioCtx.destination);
    }

    if (this.audioCtx.state === 'suspended') {
      await this.audioCtx.resume();
    }
  }

  /**
   * Base64 string to ArrayBuffer
   */
  private base64ToArrayBuffer(base64: string): ArrayBuffer {
    const binaryString = window.atob(base64);
    const len = binaryString.length;
    const bytes = new Uint8Array(len);
    for (let i = 0; i < len; i++) {
      bytes[i] = binaryString.charCodeAt(i);
    }
    return bytes.buffer;
  }

  /**
   * Convert raw PCM 16-bit 16k mono data to AudioBuffer
   */
  private pcmToAudioBuffer(arrayBuffer: ArrayBuffer): AudioBuffer | null {
    if (!this.audioCtx) return null;

    // Assumption: Backend sends 16kHz, 16-bit, Mono (1 channel)
    const sampleRate = 16000;
    const numChannels = 1;

    // Create Int16 view of the raw bytes
    const int16Data = new Int16Array(arrayBuffer);
    
    // Create AudioBuffer
    const audioBuffer = this.audioCtx.createBuffer(numChannels, int16Data.length, sampleRate);
    
    // Get channel data (Float32Array)
    const channelData = audioBuffer.getChannelData(0);

    // Convert Int16 (-32768 to 32767) to Float32 (-1.0 to 1.0)
    for (let i = 0; i < int16Data.length; i++) {
      channelData[i] = int16Data[i] / 32768.0;
    }

    return audioBuffer;
  }

  /**
   * Queues audio data for playback.
   * Expects RAW PCM 16k 16bit Mono in Base64 (from backend 'audio' field)
   */
  public async queueAudio(base64Data: string) {
    if (!this.audioCtx) return;

    try {
      const arrayBuffer = this.base64ToArrayBuffer(base64Data);
      
      // Since backend sends raw PCM, do NOT use decodeAudioData.
      // Manually convert PCM bytes to AudioBuffer.
      const audioBuffer = this.pcmToAudioBuffer(arrayBuffer);
      
      if (audioBuffer) {
        this.audioQueue.push(audioBuffer);
        this.processQueue();
      }
    } catch (e) {
      console.error("Error processing audio data:", e);
    }
  }

  /**
   * Processes the queue sequentially.
   */
  private processQueue() {
    if (this.isPlaying || this.audioQueue.length === 0 || !this.audioCtx || !this.analyser) {
      return;
    }

    const buffer = this.audioQueue.shift();
    if (!buffer) return;

    this.isPlaying = true;
    const source = this.audioCtx.createBufferSource();
    source.buffer = buffer;
    
    // Connect source to analyser (to drive mouth)
    source.connect(this.analyser);
    
    source.onended = () => {
      this.isPlaying = false;
      this.processQueue();
    };

    source.start(0);
  }

  /**
   * Returns the current energy level (0.0 to 1.0) for mouth driving.
   */
  public getEnergy(): number {
    if (!this.analyser || !this.isPlaying) return 0;

    this.analyser.getByteTimeDomainData(this.dataArray);

    let sum = 0;
    // Calculate RMS (Root Mean Square)
    for (let i = 0; i < this.dataArray.length; i++) {
      // Convert 0..255 to -1..1
      const v = (this.dataArray[i] - 128) / 128;
      sum += v * v;
    }
    const rms = Math.sqrt(sum / this.dataArray.length);

    // Normalize and gate noise
    const noiseFloor = 0.01; 
    const gain = 5; // Sensitivity multiplier
    
    let energy = Math.max(0, (rms - noiseFloor) * gain);
    return Math.min(energy, 1.0); // Clamp to max 1
  }

  public getContextState() {
    return this.audioCtx?.state;
  }
}

export const audioManager = new AudioManager();