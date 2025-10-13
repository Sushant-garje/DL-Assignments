import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import audioBufferToWav from "audiobuffer-to-wav";


class SignLanguageAnimator {
  constructor() {
    this.scene = null;
    this.camera = null;
    this.renderer = null;
    this.controls = null;
    this.model = null;
    this.clock = new THREE.Clock();
    this.animationData = null;
    this.totalWords = 0;
    this.isPlaying = false;
    this.currentFrame = 0;
    this.totalFrames = 0;
    this.frameTimer = 0;
    this.frameInterval = 1000 / 25;
    this.animationScale = 1.0;
    this.coordinateSystemFix = true;

    this.boneMapping = new Map();
    this.originalBoneRotations = new Map();
    this.originalBonePositions = new Map();

    // Backend API configuration
    this.API_BASE_URL = ' https://shravan-fast-backend.onrender.com';
    this.mediaRecorder = null;
    this.audioChunks = [];

    this.init();
    this.setupEventListeners();
    this.loadAssets();
    this.animate();
  }

  init() {
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x2a2a2a);

    this.camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 1000);
    this.camera.position.set(0, 1.5, 3);
    this.camera.lookAt(0, 1, 0);

    this.renderer = new THREE.WebGLRenderer({ antialias: true });
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    document.body.appendChild(this.renderer.domElement);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.target.set(0, 1, 0);
    this.controls.update();
    this.setupGridAndAxes();

    this.setupLighting();
    window.addEventListener('resize', () => this.onWindowResize(), false);
  }

  setupGridAndAxes() {
    const axesHelper = new THREE.AxesHelper(5);
    this.scene.add(axesHelper);

    const gridHelper = new THREE.GridHelper(10, 20, 0x444444, 0x444444);
    gridHelper.position.y = 0;
    this.scene.add(gridHelper);

    const xyGridGeometry = new THREE.PlaneGeometry(10, 10, 20, 20);
    const xyGridMaterial = new THREE.MeshBasicMaterial({
      color: 0x333333,
      wireframe: true,
      transparent: true,
      opacity: 0.3
    });
    const xyGrid = new THREE.Mesh(xyGridGeometry, xyGridMaterial);
    xyGrid.position.set(0, 0, -2);
    this.scene.add(xyGrid);

    const yzGridGeometry = new THREE.PlaneGeometry(10, 10, 20, 20);
    const yzGridMaterial = new THREE.MeshBasicMaterial({
      color: 0x333333,
      wireframe: true,
      transparent: true,
      opacity: 0.3
    });
    const yzGrid = new THREE.Mesh(yzGridGeometry, yzGridMaterial);
    yzGrid.rotation.y = Math.PI / 2;
    yzGrid.position.set(-2, 0, 0);
    this.scene.add(yzGrid);
  }

  setupLighting() {
    const ambientLight = new THREE.AmbientLight(0x404040, 0.8);
    this.scene.add(ambientLight);

    const directionalLight = new THREE.DirectionalLight(0xffffff, 2);
    directionalLight.position.set(5, 5, 5);
    directionalLight.castShadow = true;
    this.scene.add(directionalLight);

    const frontLight = new THREE.DirectionalLight(0xffffff, 5);
    frontLight.position.set(0, 5, 5);
    this.scene.add(frontLight);
  }

  // **UPDATED:** Add event listener for repeat button
  setupEventListeners() {
    document.getElementById('playBtn').addEventListener('click', () => this.playAnimation());
    document.getElementById('pauseBtn').addEventListener('click', () => this.pauseAnimation());
    document.getElementById('resetBtn').addEventListener('click', () => this.resetAnimation());
    document.getElementById('repeatBtn').addEventListener('click', () => this.repeatAnimation());
    
    // Voice input controls
    document.getElementById('startRecordBtn').addEventListener('click', () => this.startRecording());
    document.getElementById('stopRecordBtn').addEventListener('click', () => this.stopRecording());
    
    // Text input control
    document.getElementById('processTextBtn').addEventListener('click', () => this.processTextInput());
  }

  async loadAssets() {
    try {
      document.getElementById('info').innerHTML = '<div style="color: #ffaa00;">Loading assets...</div>';

      await this.loadModel();

      document.getElementById('playBtn').disabled = false;
      document.getElementById('resetBtn').disabled = false;
      document.getElementById('startRecordBtn').disabled = false;
      document.getElementById('processTextBtn').disabled = false;
      
      document.getElementById('info').innerHTML = `
        <div style="color: #4CAF50;">Model loaded! Ready for voice or text input.</div>
      `;

    } catch (error) {
      console.error('Error loading assets:', error);
      document.getElementById('info').innerHTML = `<div style="color: #ff4444;">Error: ${error.message}</div>`;
    }
  }

  loadModel() {
    return new Promise((resolve, reject) => {
      const loader = new GLTFLoader();

      loader.load('/model.glb', (gltf) => {
        this.model = gltf.scene;
        this.scene.add(this.model);

        this.model.position.set(0, -1, 0);
        this.model.scale.set(2, 2, 2);

        this.model.traverse((child) => {
          if (child.isMesh) {
            child.castShadow = true;
            child.receiveShadow = true;
          }
        });

        this.setupBoneMapping();
        console.log('Model loaded');
        resolve();

      }, undefined, (error) => {
        console.error('Error loading model:', error);
        reject(new Error('Failed to load model.glb'));
      });
    });
  }

  setupBoneMapping() {
    if (!this.model) return;

    this.boneMapping.clear();
    this.originalBoneRotations.clear();
    this.originalBonePositions.clear();

    const boneNames = {
      'ROOT': 'Hips',
      'SPI1': 'Spine',
      'SPI2': 'Spine1',
      'SPI3': 'Spine2',
      'NEC1': 'Neck',
      'HEAD': 'Head',
      'LEYE': 'LeftEye',
      'REYE': 'RightEye',

      // Left arm
      'LCLR': 'LeftShoulder',
      'LUPA': 'LeftArm',
      'LLRA': 'LeftForeArm',
      'LWRI': 'LeftHand',

      // Left fingers
      'LTH1': 'LeftHandThumb1',
      'LTH2': 'LeftHandThumb2',
      'LTH3': 'LeftHandThumb3',
      'EN06': 'LeftHandThumb4',

      'LIF1': 'LeftHandIndex1',
      'LIF2': 'LeftHandIndex2',
      'LIF3': 'LeftHandIndex3',
      'EN05': 'LeftHandIndex4',

      'LMF1': 'LeftHandMiddle1',
      'LMF2': 'LeftHandMiddle2',
      'LMF3': 'LeftHandMiddle3',
      'EN04': 'LeftHandMiddle4',

      'LRF1': 'LeftHandRing1',
      'LRF2': 'LeftHandRing2',
      'LRF3': 'LeftHandRing3',
      'EN03': 'LeftHandRing4',

      'LPF1': 'LeftHandPinky1',
      'LPF2': 'LeftHandPinky2',
      'LPF3': 'LeftHandPinky3',
      'EN02': 'LeftHandPinky4',

      // Right arm
      'RCLR': 'RightShoulder',
      'RUPA': 'RightArm',
      'RLRA': 'RightForeArm',
      'RWRI': 'RightHand',

      // Right fingers
      'RTH1': 'RightHandThumb1',
      'RTH2': 'RightHandThumb2',
      'RTH3': 'RightHandThumb3',
      'EN07': 'RightHandThumb4',

      'RIF1': 'RightHandIndex1',
      'RIF2': 'RightHandIndex2',
      'RIF3': 'RightHandIndex3',
      'EN08': 'RightHandIndex4',

      'RMF1': 'RightHandMiddle1',
      'RMF2': 'RightHandMiddle2',
      'RMF3': 'RightHandMiddle3',
      'EN09': 'RightHandMiddle4',

      'RRF1': 'RightHandRing1',
      'RRF2': 'RightHandRing2',
      'RRF3': 'RightHandRing3',
      'EN10': 'RightHandRing4',

      'RPF1': 'RightHandPinky1',
      'RPF2': 'RightHandPinky2',
      'RPF3': 'RightHandPinky3',
      'EN11': 'RightHandPinky4',

      // Legs
      'LTHG': 'LeftUpLeg',
      'LCLF': 'LeftLeg',
      'LFOT': 'LeftFoot',
      'EN12': 'LeftToeBase',

      'RTHG': 'RightUpLeg',
      'RCLF': 'RightLeg',
      'RFOT': 'RightFoot',
      'EN13': 'RightToeBase'
    };

    this.model.traverse((child) => {
      if (child.isBone || child.type === 'Bone') {
        for (const [dataName, modelBoneName] of Object.entries(boneNames)) {
          if (child.name === modelBoneName) {
            this.boneMapping.set(dataName, child);
            this.originalBoneRotations.set(dataName, child.rotation.clone());
            this.originalBonePositions.set(dataName, child.position.clone());
            break;
          }
        }
      }
    });

    console.log(`Mapped ${this.boneMapping.size} bones`);
  }

  // // Voice Recording Methods
  // async startRecording() {
  //   try {
  //     const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
  //     this.mediaRecorder = new MediaRecorder(stream);
  //     this.audioChunks = [];

  //     this.mediaRecorder.ondataavailable = (event) => {
  //       this.audioChunks.push(event.data);
  //     };
  //     console.log(this.audioChunks)

  //     this.mediaRecorder.onstop = () => {
  //       const audioBlob = new Blob(this.audioChunks, { type: 'audio/wav' });
  //       console.log(audioBlob)
  //       this.processVoiceInput(audioBlob);
  //     };

  //     this.mediaRecorder.start();
  //     document.getElementById('startRecordBtn').disabled = true;
  //     document.getElementById('stopRecordBtn').disabled = false;
      
  //     document.getElementById('info').innerHTML = '<div style="color: #ff6600;">Recording... Click stop when finished.</div>';
  //   } catch (error) {
  //     console.error('Error starting recording:', error);
  //     document.getElementById('info').innerHTML = '<div style="color: #ff4444;">Error accessing microphone!</div>';
  //   }
  // }

  // stopRecording() {
  //   if (this.mediaRecorder && this.mediaRecorder.state === 'recording') {
  //     this.mediaRecorder.stop();
  //     this.mediaRecorder.stream.getTracks().forEach(track => track.stop());
      
  //     document.getElementById('startRecordBtn').disabled = false;
  //     document.getElementById('stopRecordBtn').disabled = true;
      
  //     document.getElementById('info').innerHTML = '<div style="color: #ffaa00;">Processing voice input...</div>';
  //   }
  // }

  // async processVoiceInput(audioBlob) {
  //   try {
  //     const formData = new FormData();
  //     formData.append('audio', audioBlob, 'recording.wav');

  //     const response = await fetch(`${this.API_BASE_URL}/voice-to-animation/`, {
  //       method: 'POST',
  //       body: formData
  //     });

  //     if (!response.ok) {
  //       throw new Error(`HTTP error! status: ${response.status}`);
  //     }

  //     const data = await response.json();
  //     this.loadAnimationFromAPI(data);

  //   } catch (error) {
  //     console.error('Error processing voice input:', error);
  //     document.getElementById('info').innerHTML = `<div style="color: #ff4444;">Error processing voice: ${error.message}</div>`;
  //   }
  // }

  // Voice Recording Methods

  audioBufferToWav(buffer) {
  let numOfChan = buffer.numberOfChannels,
      length = buffer.length * numOfChan * 2 + 44,
      bufferArray = new ArrayBuffer(length),
      view = new DataView(bufferArray),
      channels = [],
      sampleRate = buffer.sampleRate,
      offset = 0,
      pos = 0;

  // write WAV header
  function setUint16(data) { view.setUint16(pos, data, true); pos += 2; }
  function setUint32(data) { view.setUint32(pos, data, true); pos += 4; }

  setUint32(0x46464952); // "RIFF"
  setUint32(length - 8); // file length - 8
  setUint32(0x45564157); // "WAVE"

  setUint32(0x20746d66); // "fmt " chunk
  setUint32(16); // length = 16
  setUint16(1); // PCM (uncompressed)
  setUint16(numOfChan);
  setUint32(sampleRate);
  setUint32(sampleRate * 2 * numOfChan);
  setUint16(numOfChan * 2);
  setUint16(16); // bits per sample

  setUint32(0x61746164); // "data" - chunk
  setUint32(length - pos - 4);

  // write interleaved data
  for (let i = 0; i < numOfChan; i++) {
    channels.push(buffer.getChannelData(i));
  }

  while (pos < length) {
    for (let i = 0; i < numOfChan; i++) {
      let sample = Math.max(-1, Math.min(1, channels[i][offset])); // clamp
      view.setInt16(pos, sample < 0 ? sample * 0x8000 : sample * 0x7FFF, true);
      pos += 2;
    }
    offset++;
  }

  return bufferArray;
}



async startRecording() {
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    this.mediaRecorder = new MediaRecorder(stream);
    this.audioChunks = [];

    this.mediaRecorder.ondataavailable = (event) => {
      if (event.data.size > 0) {
        this.audioChunks.push(event.data);
      }
    };

    this.mediaRecorder.onstop = async () => {
    const audioBlob = new Blob(this.audioChunks, { type: 'audio/webm' });
    console.log("🎤 Raw audioBlob:", audioBlob);

    const arrayBuffer = await audioBlob.arrayBuffer();
    console.log("📦 ArrayBuffer (length):", arrayBuffer.byteLength);

    const audioBuffer = await new AudioContext().decodeAudioData(arrayBuffer);
    console.log("🔊 Decoded AudioBuffer:", audioBuffer);

    // Convert to WAV
    // const wavBuffer = audioBufferToWav(audioBuffer);
    const wavBuffer = this.audioBufferToWav(audioBuffer);
    console.log("📀 WAV buffer length:", wavBuffer.byteLength);

    const wavBlob = new Blob([wavBuffer], { type: "audio/wav" });
    console.log("🎶 Final wavBlob:", wavBlob);

    // // ✅ Optional: create a preview audio player
    // const audioURL = URL.createObjectURL(wavBlob);
    // const player = document.createElement("audio");
    // player.controls = true;
    // player.src = audioURL;
    // document.body.appendChild(player);

    const wavUrl = URL.createObjectURL(wavBlob);
    const audioElement = new Audio(wavUrl);
    audioElement.controls = true;  // show play/pause
    document.body.appendChild(audioElement);
    // audioElement.play();

    // Instead of sending immediately, check first
    await this.processVoiceInput(wavBlob);
  };

    this.mediaRecorder.start();
    document.getElementById('startRecordBtn').disabled = true;
    document.getElementById('stopRecordBtn').disabled = false;

    document.getElementById('info').innerHTML =
      '<div style="color: #ff6600;">Recording... Click stop when finished.</div>';
  } catch (error) {
    console.error('Error starting recording:', error);
    document.getElementById('info').innerHTML =
      '<div style="color: #ff4444;">Error accessing microphone!</div>';
  }
}

stopRecording() {
  if (this.mediaRecorder && this.mediaRecorder.state === 'recording') {
    this.mediaRecorder.stop();
    this.mediaRecorder.stream.getTracks().forEach(track => track.stop());

    document.getElementById('startRecordBtn').disabled = false;
    document.getElementById('stopRecordBtn').disabled = true;

    document.getElementById('info').innerHTML =
      '<div style="color: #ffaa00;">Processing voice input...</div>';
  }
}

async processVoiceInput(audioBlob) {
  try {
    const formData = new FormData();
    formData.append('audio', audioBlob, 'recording.wav');
    console.log("API URL:", this.API_BASE_URL);

    const response = await fetch(`${this.API_BASE_URL}/voice-to-keywords/`, {
      method: 'POST',
      body: formData
    });

    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(`HTTP ${response.status}: ${errorText}`);
    }

    const data = await response.json();
    console.log("✅ Backend Response:", data);

    // Call your animation loader with returned ISL gloss/keywords
    this.loadAnimationFromAPI(data);

    document.getElementById('info').innerHTML =
      '<div style="color: #44cc44;">Voice processed successfully!</div>';
  } catch (error) {
    console.error('Error processing voice input:', error);
    document.getElementById('info').innerHTML =
      `<div style="color: #ff4444;">Error processing voice: ${error.message}</div>`;
  }
}



  async processTextInput() {
    const textInput = document.getElementById('textInput');
    const text = textInput.value.trim();

    if (!text) {
      alert('Please enter some text!');
      return;
    }
    console.log("Processing text:", text);

    try {
      document.getElementById('info').innerHTML = '<div style="color: #ffaa00;">Processing text input...</div>';

      const response = await fetch(`${this.API_BASE_URL}/keyboard-to-keywords/`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          text: text
        })
      });
      console.log(response)

      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }

      const data = await response.json();
      this.loadAnimationFromAPI(data);

    } catch (error) {
      console.error('Error processing text input:', error);
      document.getElementById('info').innerHTML = `<div style="color: #ff4444;">Error processing text: ${error.message}</div>`;
    }
  }

  // **UPDATED:** Disable repeat button initially
  // loadAnimationFromAPI(apiResponse) {
  //   try {
  //     this.animationData = apiResponse.animation_data;

  //     this.totalFrames = this.animationData.length;
  //     this.currentFrame = 0;

  //     document.getElementById('playBtn').disabled = false;
  //     document.getElementById('resetBtn').disabled = false;
  //     document.getElementById('repeatBtn').disabled = true; // Disabled until animation completes
      
  //     document.getElementById('info').innerHTML = `
  //       <div>Original Text: "${apiResponse.recognized_text || apiResponse.recognized_text || 'Voice Input'}"</div>
  //       <div>Gloss Text: ${apiResponse.Gloss_text || 'N/A'}</div>
  //       <div>Animation Progress: <span id="progress">0%</span></div>
  //       <div>Current Frame: <span id="frame">0</span></div>
  //       <div>Total Frames: <span id="totalFrames">${this.totalFrames}</span></div>
  //       <div style="color: #4CAF50;">Ready to animate!</div>
  //     `;

  //     // <div>Found Words: ${apiResponse.found_words ? apiResponse.found_words.join(', ') : 'N/A'}</div>
  //     //   <div>Missing Words: ${apiResponse.missing_words && apiResponse.missing_words.length > 0 ? apiResponse.missing_words.join(', ') : 'None'}</div>

  //     console.log(`Animation loaded: ${this.totalFrames} frames`);
  //     console.log('Sample frame data:', this.animationData[0]);
  //   } catch (error) {
  //     console.error('Error loading animation from API:', error);
  //     document.getElementById('info').innerHTML = `<div style="color: #ff4444;">Error loading animation: ${error.message}</div>`;
  //   }
  // }

  loadAnimationFromAPI(apiResponse) {
  try {
    // Merge all frames from words into one array
    this.animationData = Object.values(apiResponse.animation_data).flat();

    this.totalFrames = this.animationData.length;
    this.currentFrame = 0;

    document.getElementById('playBtn').disabled = false;
    document.getElementById('resetBtn').disabled = false;
    document.getElementById('repeatBtn').disabled = true;

    document.getElementById('info').innerHTML = `
      <div>Original Text: "${apiResponse.recognized_text || 'Voice Input'}"</div>
      <div>Gloss Text: ${apiResponse.Gloss_text || 'N/A'}</div>
      <div>Animation Progress: <span id="progress">0%</span></div>
      <div>Current Frame: <span id="frame">0</span></div>
      <div>Total Frames: <span id="totalFrames">${this.totalFrames}</span></div>
      <div style="color: #4CAF50;">Ready to animate!</div>
    `;

    console.log(`Animation loaded: ${this.totalFrames} frames`);
    console.log('Sample frame data:', this.animationData[0]);
  } catch (error) {
    console.error('Error loading animation from API:', error);
    document.getElementById('info').innerHTML = `<div style="color: #ff4444;">Error loading animation: ${error.message}</div>`;
  }
}

  playAnimation() {
    if (!this.animationData || !this.model) {
      alert('No animation loaded yet!');
      return;
    }

    this.isPlaying = true;
    this.currentFrame = 0; // Start from beginning
    document.getElementById('playBtn').disabled = true;
    document.getElementById('pauseBtn').disabled = false;
    document.getElementById('repeatBtn').disabled = true;
  }

  // **NEW:** Repeat animation method
  repeatAnimation() {
    if (!this.animationData || !this.model) {
      alert('No animation loaded yet!');
      return;
    }

    this.isPlaying = true;
    this.currentFrame = 0;
    document.getElementById('playBtn').disabled = true;
    document.getElementById('pauseBtn').disabled = false;
    document.getElementById('repeatBtn').disabled = true;
  }

  pauseAnimation() {
    this.isPlaying = false;
    document.getElementById('playBtn').disabled = false;
    document.getElementById('pauseBtn').disabled = true;
  }

  resetAnimation() {
    this.isPlaying = false;
    this.currentFrame = 0;
    this.frameTimer = 0;

    document.getElementById('playBtn').disabled = false;
    document.getElementById('pauseBtn').disabled = true;
    document.getElementById('repeatBtn').disabled = true;

    for (const [boneName, originalRotation] of this.originalBoneRotations) {
      const bone = this.boneMapping.get(boneName);
      if (bone) {
        bone.rotation.copy(originalRotation);
        if (boneName === 'ROOT') {
          bone.position.copy(this.originalBonePositions.get(boneName));
        }
      }
    }

    this.updateProgress();
  }

  // **UPDATED:** Stop animation when it completes and enable repeat button
  updateAnimation(deltaTime) {
    if (!this.isPlaying || !this.animationData) return;

    this.frameTimer += deltaTime * 1000;

    if (this.frameTimer >= this.frameInterval) {
      if (this.currentFrame < this.totalFrames) {
        const frameData = this.animationData[this.currentFrame];
        this.applyFrameData(frameData);
        this.currentFrame++;
        this.updateProgress();
      } else {
        // Animation completed - stop and enable repeat
        this.isPlaying = false;
        document.getElementById('playBtn').disabled = false;
        document.getElementById('pauseBtn').disabled = true;
        document.getElementById('repeatBtn').disabled = false;
      }

      this.frameTimer = 0;
    }
  }

  applyFrameData(frameData) {
    const armBones = new Set([
      'LCLR', 'LUPA', 'LLRA', 'LWRI',
      'LTH1', 'LTH2', 'LTH3', 'EN06',
      'LIF1', 'LIF2', 'LIF3', 'EN05',
      'LMF1', 'LMF2', 'LMF3', 'EN04',
      'LRF1', 'LRF2', 'LRF3', 'EN03',
      'LPF1', 'LPF2', 'LPF3', 'EN02',
      'RCLR', 'RUPA', 'RLRA', 'RWRI',
      'RTH1', 'RTH2', 'RTH3', 'EN07',
      'RIF1', 'RIF2', 'RIF3', 'EN08',
      'RMF1', 'RMF2', 'RMF3', 'EN09',
      'RRF1', 'RRF2', 'RRF3', 'EN10',
      'RPF1', 'RPF2', 'RPF3', 'EN11',
      'SPI1', 'SPI2', 'SPI3', 'NEC1', 'HEAD', 'LEYE', 'REYE'
    ]);

    const shoulderLeftRotation = new THREE.Quaternion();
    shoulderLeftRotation.setFromAxisAngle(new THREE.Vector3(0, 1, 0), -Math.PI/2);

    frameData.bones.forEach(boneData => {
      if (!boneData.id4cc) return;
      if (!armBones.has(boneData.id4cc)) return;
      const bone = this.boneMapping.get(boneData.id4cc);
      if (!bone) return;

      if (boneData.rot && Array.isArray(boneData.rot) && boneData.rot.length === 4) {
        const quaternion = new THREE.Quaternion(
          boneData.rot[2],
          boneData.rot[0],
          boneData.rot[1],
          boneData.rot[3]
        );

        if (boneData.id4cc === 'LCLR' || boneData.id4cc === 'RCLR') {
          quaternion.premultiply(shoulderLeftRotation);
        }

        if (quaternion.length() > 0) {
          quaternion.normalize();
          bone.setRotationFromQuaternion(quaternion);
        }
      }
    });
  }

  updateProgress() {
    if (this.totalFrames === 0) return;

    const progress = Math.round((this.currentFrame / this.totalFrames) * 100);
    const progressElement = document.getElementById('progress');
    const frameElement = document.getElementById('frame');

    if (progressElement) progressElement.textContent = progress + '%';
    if (frameElement) frameElement.textContent = this.currentFrame;
  }

  onWindowResize() {
    this.camera.aspect = window.innerWidth / window.innerHeight;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(window.innerWidth, window.innerHeight);
  }

  animate() {
    requestAnimationFrame(() => this.animate());

    const deltaTime = this.clock.getDelta();
    this.updateAnimation(deltaTime);
    this.controls.update();
    this.renderer.render(this.scene, this.camera);
  }
}

new SignLanguageAnimator();
