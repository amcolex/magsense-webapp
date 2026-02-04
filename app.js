// MagSense - Raw Magnetometer Sampling with Moving Average

class MagSense {
  constructor() {
    this.sensor = null;
    this.isRunning = false;
    
    // Buffers for moving average (circular buffer approach)
    this.bufferX = [];
    this.bufferY = [];
    this.bufferZ = [];
    this.windowSize = 50;
    
    // History for plotting
    this.historySize = 500;
    this.historyX = [];
    this.historyY = [];
    this.historyZ = [];
    this.historyMag = [];
    
    // Sample rate tracking
    this.sampleCount = 0;
    this.lastRateUpdate = performance.now();
    this.currentRate = 0;
    
    // DOM elements
    this.statusEl = document.getElementById('status');
    this.rateEl = document.getElementById('rate');
    this.xValEl = document.getElementById('x-val');
    this.yValEl = document.getElementById('y-val');
    this.zValEl = document.getElementById('z-val');
    this.magValEl = document.getElementById('mag-val');
    this.windowSlider = document.getElementById('window-size');
    this.windowValEl = document.getElementById('window-val');
    this.historySlider = document.getElementById('history-size');
    this.historyValEl = document.getElementById('history-val');
    this.startBtn = document.getElementById('start-btn');
    this.errorEl = document.getElementById('error-msg');
    this.canvas = document.getElementById('chart');
    this.ctx = this.canvas.getContext('2d');
    
    this.setupEventListeners();
    this.resizeCanvas();
    this.drawEmptyChart();
    
    window.addEventListener('resize', () => this.resizeCanvas());
  }
  
  setupEventListeners() {
    this.startBtn.addEventListener('click', () => this.toggle());
    
    this.windowSlider.addEventListener('input', (e) => {
      this.windowSize = parseInt(e.target.value);
      this.windowValEl.textContent = this.windowSize;
    });
    
    this.historySlider.addEventListener('input', (e) => {
      this.historySize = parseInt(e.target.value);
      this.historyValEl.textContent = this.historySize;
      // Trim history if needed
      this.trimHistory();
    });
  }
  
  resizeCanvas() {
    const rect = this.canvas.parentElement.getBoundingClientRect();
    const dpr = window.devicePixelRatio || 1;
    this.canvas.width = rect.width * dpr;
    this.canvas.height = rect.height * dpr;
    this.canvas.style.width = rect.width + 'px';
    this.canvas.style.height = rect.height + 'px';
    this.ctx.scale(dpr, dpr);
    this.canvasWidth = rect.width;
    this.canvasHeight = rect.height;
    
    if (!this.isRunning) {
      this.drawEmptyChart();
    }
  }
  
  async toggle() {
    if (this.isRunning) {
      this.stop();
    } else {
      await this.start();
    }
  }
  
  async start() {
    // Check for sensor support
    if (!('Magnetometer' in window)) {
      this.showError('Magnetometer API not supported. Try Chrome on Android with HTTPS.');
      return;
    }
    
    try {
      // Request permission
      const result = await navigator.permissions.query({ name: 'magnetometer' });
      if (result.state === 'denied') {
        this.showError('Magnetometer permission denied. Please enable in browser settings.');
        return;
      }
      
      // Create sensor with maximum frequency (0 = as fast as possible)
      this.sensor = new Magnetometer({ frequency: 0 });
      
      this.sensor.addEventListener('reading', () => this.onReading());
      this.sensor.addEventListener('error', (e) => this.onError(e));
      
      this.sensor.start();
      this.isRunning = true;
      this.updateUI();
      this.startRateMonitor();
      this.startRenderLoop();
      
    } catch (err) {
      this.showError(`Failed to start: ${err.message}`);
    }
  }
  
  stop() {
    if (this.sensor) {
      this.sensor.stop();
      this.sensor = null;
    }
    this.isRunning = false;
    this.updateUI();
    
    if (this.rateInterval) {
      clearInterval(this.rateInterval);
      this.rateInterval = null;
    }
    if (this.renderFrame) {
      cancelAnimationFrame(this.renderFrame);
      this.renderFrame = null;
    }
  }
  
  onReading() {
    const { x, y, z } = this.sensor;
    
    // Add to moving average buffers
    this.bufferX.push(x);
    this.bufferY.push(y);
    this.bufferZ.push(z);
    
    // Trim buffers to window size
    if (this.bufferX.length > this.windowSize) {
      this.bufferX.shift();
      this.bufferY.shift();
      this.bufferZ.shift();
    }
    
    // Compute moving averages
    const avgX = this.average(this.bufferX);
    const avgY = this.average(this.bufferY);
    const avgZ = this.average(this.bufferZ);
    const magnitude = Math.sqrt(avgX * avgX + avgY * avgY + avgZ * avgZ);
    
    // Store for plotting
    this.historyX.push(avgX);
    this.historyY.push(avgY);
    this.historyZ.push(avgZ);
    this.historyMag.push(magnitude);
    this.trimHistory();
    
    // Track sample rate
    this.sampleCount++;
    
    // Store latest values for display
    this.latestX = avgX;
    this.latestY = avgY;
    this.latestZ = avgZ;
    this.latestMag = magnitude;
  }
  
  average(arr) {
    if (arr.length === 0) return 0;
    let sum = 0;
    for (let i = 0; i < arr.length; i++) {
      sum += arr[i];
    }
    return sum / arr.length;
  }
  
  trimHistory() {
    while (this.historyX.length > this.historySize) {
      this.historyX.shift();
      this.historyY.shift();
      this.historyZ.shift();
      this.historyMag.shift();
    }
  }
  
  startRateMonitor() {
    this.sampleCount = 0;
    this.lastRateUpdate = performance.now();
    
    this.rateInterval = setInterval(() => {
      const now = performance.now();
      const elapsed = (now - this.lastRateUpdate) / 1000;
      this.currentRate = Math.round(this.sampleCount / elapsed);
      this.rateEl.textContent = `${this.currentRate} Hz`;
      this.sampleCount = 0;
      this.lastRateUpdate = now;
    }, 1000);
  }
  
  startRenderLoop() {
    const render = () => {
      if (!this.isRunning) return;
      
      // Update value displays
      if (this.latestX !== undefined) {
        this.xValEl.textContent = this.latestX.toFixed(1);
        this.yValEl.textContent = this.latestY.toFixed(1);
        this.zValEl.textContent = this.latestZ.toFixed(1);
        this.magValEl.textContent = this.latestMag.toFixed(1);
      }
      
      this.drawChart();
      this.renderFrame = requestAnimationFrame(render);
    };
    render();
  }
  
  drawEmptyChart() {
    const { ctx, canvasWidth, canvasHeight } = this;
    ctx.fillStyle = '#12121a';
    ctx.fillRect(0, 0, canvasWidth, canvasHeight);
    
    ctx.fillStyle = '#6a6a80';
    ctx.font = '14px Outfit, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('Press Start to begin sampling', canvasWidth / 2, canvasHeight / 2);
  }
  
  drawChart() {
    const { ctx, canvasWidth, canvasHeight, historyX, historyY, historyZ, historyMag } = this;
    
    // Clear
    ctx.fillStyle = '#12121a';
    ctx.fillRect(0, 0, canvasWidth, canvasHeight);
    
    if (historyMag.length < 2) return;
    
    // Find range for auto-scaling (use magnitude range for all)
    let min = Infinity, max = -Infinity;
    for (let i = 0; i < historyMag.length; i++) {
      min = Math.min(min, historyX[i], historyY[i], historyZ[i]);
      max = Math.max(max, historyX[i], historyY[i], historyZ[i]);
    }
    
    // Add padding
    const range = max - min || 1;
    min -= range * 0.1;
    max += range * 0.1;
    
    const padding = { left: 5, right: 5, top: 10, bottom: 10 };
    const plotWidth = canvasWidth - padding.left - padding.right;
    const plotHeight = canvasHeight - padding.top - padding.bottom;
    
    // Draw zero line if in range
    if (min < 0 && max > 0) {
      const zeroY = padding.top + plotHeight * (1 - (0 - min) / (max - min));
      ctx.strokeStyle = '#2a2a3a';
      ctx.lineWidth = 1;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.moveTo(padding.left, zeroY);
      ctx.lineTo(canvasWidth - padding.right, zeroY);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    
    // Draw lines
    const colors = {
      x: '#ff3366',
      y: '#00ff88',
      z: '#3399ff'
    };
    
    const drawLine = (data, color) => {
      ctx.strokeStyle = color;
      ctx.lineWidth = 1.5;
      ctx.lineJoin = 'round';
      ctx.lineCap = 'round';
      ctx.beginPath();
      
      for (let i = 0; i < data.length; i++) {
        const x = padding.left + (i / (this.historySize - 1)) * plotWidth;
        const y = padding.top + plotHeight * (1 - (data[i] - min) / (max - min));
        
        if (i === 0) {
          ctx.moveTo(x, y);
        } else {
          ctx.lineTo(x, y);
        }
      }
      ctx.stroke();
    };
    
    drawLine(historyX, colors.x);
    drawLine(historyY, colors.y);
    drawLine(historyZ, colors.z);
    
    // Draw legend
    ctx.font = '11px JetBrains Mono, monospace';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    
    const legendY = 8;
    let legendX = 10;
    
    ['X', 'Y', 'Z'].forEach((label, i) => {
      const color = [colors.x, colors.y, colors.z][i];
      ctx.fillStyle = color;
      ctx.fillRect(legendX, legendY, 12, 3);
      ctx.fillText(label, legendX + 16, legendY - 3);
      legendX += 40;
    });
    
    // Draw scale
    ctx.fillStyle = '#6a6a80';
    ctx.textAlign = 'right';
    ctx.fillText(`${max.toFixed(0)}μT`, canvasWidth - 8, 8);
    ctx.fillText(`${min.toFixed(0)}μT`, canvasWidth - 8, canvasHeight - 16);
  }
  
  onError(event) {
    this.showError(`Sensor error: ${event.error.message}`);
    this.stop();
  }
  
  showError(msg) {
    this.errorEl.textContent = msg;
    this.errorEl.classList.remove('hidden');
    setTimeout(() => {
      this.errorEl.classList.add('hidden');
    }, 5000);
  }
  
  updateUI() {
    if (this.isRunning) {
      this.statusEl.className = 'status active';
      this.statusEl.textContent = '● Active';
      this.startBtn.textContent = 'Stop Sensor';
      this.startBtn.classList.add('active');
    } else {
      this.statusEl.className = 'status offline';
      this.statusEl.textContent = '● Offline';
      this.rateEl.textContent = '0 Hz';
      this.startBtn.textContent = 'Start Sensor';
      this.startBtn.classList.remove('active');
    }
  }
}

// Initialize on load
document.addEventListener('DOMContentLoaded', () => {
  new MagSense();
});
