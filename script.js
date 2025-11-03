// Campus Navigation Path Finder - Interactive JavaScript (Frontend)

class CampusNavigator {
    constructor() {
        // Backend API URL - adjust if your backend runs on a different port
        this.apiUrl = 'http://localhost:5000';
        
        // Initial empty campus (will be loaded from backend)
        this.campus = [];
        this.start = null; // Will be set by user
        this.end = null;   // Will be set by user
        
        this.cellSize = 50;
        this.canvas = document.getElementById('campusMap');
        this.ctx = this.canvas.getContext('2d');
        this.allPaths = [];
        this.currentPathIndex = 0;
        this.isAnimating = false;
        this.animationSpeed = 5;
        
        // Selection mode
        this.selectionMode = null; // 'start' or 'end' or null
        this.isStartSelected = false;
        this.isEndSelected = false;
        
        // Campus landmarks (will be loaded from backend)
        this.landmarks = {};
        
        // Load campus data from backend
        this.loadCampusData();
    }
    
    async loadCampusData() {
        try {
            const response = await fetch(`${this.apiUrl}/api/campus`);
            if (!response.ok) {
                throw new Error('Failed to load campus data');
            }
            const data = await response.json();
            this.campus = data.campus;
            this.landmarks = data.landmarks;
            
            this.init();
        } catch (error) {
            console.error('Error loading campus data:', error);
            this.showNotification('Failed to connect to backend. Please ensure the Python server is running!', 'error');
            
            // Initialize with empty data to prevent crashes
            this.init();
        }
    }
    
    init() {
        this.setupCanvas();
        this.setupEventListeners();
        this.drawMap();
        this.updatePathInfo();
    }
    
    setupCanvas() {
        if (!this.campus || this.campus.length === 0 || !this.campus[0]) {
            return; // Wait for campus data to load
        }
        
        const containerWidth = this.canvas.parentElement.clientWidth - 100;
        const containerHeight = this.canvas.parentElement.clientHeight - 100;
        
        this.canvas.width = Math.min(containerWidth, this.campus[0].length * this.cellSize);
        this.canvas.height = Math.min(containerHeight, this.campus.length * this.cellSize);
        
        this.cellSize = Math.min(
            this.canvas.width / this.campus[0].length,
            this.canvas.height / this.campus.length
        );
    }
    
    setupEventListeners() {
        // Button events
        document.getElementById('selectStartBtn').addEventListener('click', () => this.setSelectionMode('start'));
        document.getElementById('selectEndBtn').addEventListener('click', () => this.setSelectionMode('end'));
        document.getElementById('findPathBtn').addEventListener('click', () => this.findPaths());
        document.getElementById('resetBtn').addEventListener('click', () => this.reset());
        document.getElementById('playAnimation').addEventListener('click', () => this.playAnimation());
        document.getElementById('pauseAnimation').addEventListener('click', () => this.pauseAnimation());
        document.getElementById('stopAnimation').addEventListener('click', () => this.stopAnimation());
        
        // Settings
        document.getElementById('animationSpeed').addEventListener('input', (e) => {
            this.animationSpeed = parseInt(e.target.value);
        });
        
        document.getElementById('showAllPaths').addEventListener('change', (e) => {
            this.drawMap();
        });
        
        // Location selection
        document.querySelectorAll('.location-item').forEach(item => {
            item.addEventListener('click', () => this.selectLocation(item));
        });
        
        // Canvas click for manual selection
        this.canvas.addEventListener('click', (e) => this.handleCanvasClick(e));
        
        // Window resize
        window.addEventListener('resize', () => {
            setTimeout(() => this.setupCanvas(), 100);
            this.drawMap();
        });
    }
    
    setSelectionMode(mode) {
        this.selectionMode = mode;
        
        // Update button states
        document.getElementById('selectStartBtn').classList.toggle('active', mode === 'start');
        document.getElementById('selectEndBtn').classList.toggle('active', mode === 'end');
        
        // Update instructions
        const instructions = document.getElementById('selectionInstructions');
        if (mode === 'start') {
            instructions.innerHTML = '<i class="fas fa-map-pin"></i><span>Click on the map to select START point</span>';
        } else if (mode === 'end') {
            instructions.innerHTML = '<i class="fas fa-flag-checkered"></i><span>Click on the map to select END point</span>';
        }
        
        // Change cursor
        this.canvas.style.cursor = mode ? 'crosshair' : 'default';
        
        this.showNotification(`Selection mode: ${mode.toUpperCase()}`, 'info');
    }
    
    selectLocation(item) {
        if (!this.selectionMode) {
            this.showNotification('Please select Start or End mode first!', 'warning');
            return;
        }
        
        // Remove active class from all items
        document.querySelectorAll('.location-item').forEach(i => i.classList.remove('active'));
        
        // Add active class to clicked item
        item.classList.add('active');
        
        const location = item.dataset.location;
        if (location && this.landmarks[location]) {
            const landmark = this.landmarks[location];
            this.setPoint(this.selectionMode, { x: landmark.x, y: landmark.y }, landmark.name);
        }
    }
    
    setPoint(type, point, name) {
        if (type === 'start') {
            this.start = point;
            this.isStartSelected = true;
            document.getElementById('startStatus').textContent = name || `(${point.x}, ${point.y})`;
            document.getElementById('startStatus').classList.add('selected');
        } else if (type === 'end') {
            this.end = point;
            this.isEndSelected = true;
            document.getElementById('endStatus').textContent = name || `(${point.x}, ${point.y})`;
            document.getElementById('endStatus').classList.add('selected');
        }
        
        // Clear selection mode
        this.selectionMode = null;
        document.getElementById('selectStartBtn').classList.remove('active');
        document.getElementById('selectEndBtn').classList.remove('active');
        this.canvas.style.cursor = 'default';
        
        // Update instructions
        document.getElementById('selectionInstructions').innerHTML = 
            '<i class="fas fa-mouse-pointer"></i><span>Click "Select Start" or "Select End" to begin, then click on the map</span>';
        
        // Check if ready to find path
        this.checkReadyStatus();
        this.drawMap();
        
        this.showNotification(`${type.toUpperCase()} point set: ${name || `(${point.x}, ${point.y})`}`, 'success');
    }
    
    checkReadyStatus() {
        const isReady = this.isStartSelected && this.isEndSelected;
        const readyStatus = document.getElementById('readyStatus');
        const findPathBtn = document.getElementById('findPathBtn');
        
        if (isReady) {
            readyStatus.textContent = '✅';
            readyStatus.classList.add('ready');
            findPathBtn.disabled = false;
        } else {
            readyStatus.textContent = '❌';
            readyStatus.classList.remove('ready');
            findPathBtn.disabled = true;
        }
    }
    
    handleCanvasClick(e) {
        if (!this.selectionMode) {
            this.showNotification('Please select Start or End mode first!', 'warning');
            return;
        }
        
        if (!this.campus || this.campus.length === 0 || !this.campus[0]) {
            this.showNotification('Campus data not loaded yet!', 'warning');
            return;
        }
        
        const rect = this.canvas.getBoundingClientRect();
        const x = Math.floor((e.clientX - rect.left) / this.cellSize);
        const y = Math.floor((e.clientY - rect.top) / this.cellSize);
        
        if (x >= 0 && x < this.campus[0].length && y >= 0 && y < this.campus.length) {
            if (this.campus[y][x] === 1) {
                this.setPoint(this.selectionMode, { x, y }, `(${x}, ${y})`);
            } else {
                this.showNotification('Cannot select this location - it\'s blocked!', 'error');
            }
        }
    }
    
    async findPaths() {
        if (!this.isStartSelected || !this.isEndSelected) {
            this.showNotification('Please select both start and end points first!', 'warning');
            return;
        }
        
        this.showLoading(true);
        
        try {
            // Call Python backend API
            const response = await fetch(`${this.apiUrl}/api/pathfind`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({
                    start: this.start,
                    end: this.end
                })
            });
            
            if (!response.ok) {
                throw new Error('Failed to find paths');
            }
            
            const data = await response.json();
            this.allPaths = data.paths;
            this.currentPathIndex = 0;
            
            if (this.allPaths.length === 0) {
                this.showNotification('No path found!', 'error');
            } else {
                const shortestLength = data.shortest_length;
                this.showNotification(`Found ${this.allPaths.length} paths! Shortest: ${shortestLength} steps ⭐`, 'success');
                this.drawMap();
                this.updatePathInfo();
                this.enableAnimationControls();
            }
        } catch (error) {
            console.error('Error finding paths:', error);
            this.showNotification('Failed to find paths. Please ensure the Python backend is running!', 'error');
        } finally {
            this.showLoading(false);
        }
    }
    
    drawMap() {
        this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
        
        if (!this.campus || this.campus.length === 0 || !this.campus[0]) {
            return; // Wait for campus data to load
        }
        
        const n = this.campus.length;
        const m = this.campus[0].length;
        
        // Draw grid
        for (let i = 0; i < n; i++) {
            for (let j = 0; j < m; j++) {
                const x = j * this.cellSize;
                const y = i * this.cellSize;
                
                // Draw cell background
                this.ctx.fillStyle = this.campus[i][j] === 1 ? '#f8f9fa' : '#6c757d';
                this.ctx.fillRect(x, y, this.cellSize, this.cellSize);
                
                // Draw cell border
                this.ctx.strokeStyle = '#dee2e6';
                this.ctx.lineWidth = 1;
                this.ctx.strokeRect(x, y, this.cellSize, this.cellSize);
            }
        }
        
        // Draw paths if available
        if (this.allPaths.length > 0) {
            const showAllPaths = document.getElementById('showAllPaths').checked;
            
            if (showAllPaths) {
                // Find shortest path first
                const shortestPath = this.allPaths.reduce((shortest, current) => 
                    current.length < shortest.length ? current : shortest
                );
                
                // Draw all paths with different colors, but highlight shortest path
                this.allPaths.forEach((path, index) => {
                    const isShortest = path === shortestPath;
                    if (isShortest) {
                        // Draw shortest path with special highlighting
                        this.drawShortestPath(path);
                    } else {
                        // Draw other paths with muted colors
                        const hue = (index * 360) / this.allPaths.length;
                        this.drawPath(path, `hsl(${hue}, 50%, 40%)`, 0.4);
                    }
                });
            } else {
                // Draw only shortest path with enhanced highlighting
                const shortestPath = this.allPaths.reduce((shortest, current) => 
                    current.length < shortest.length ? current : shortest
                );
                this.drawShortestPath(shortestPath);
            }
        }
        
        // Draw landmarks
        this.drawLandmarks();
        
        // Draw start and end points if selected
        if (this.start) {
            this.drawPoint(this.start, '#007bff', 'START');
        }
        if (this.end) {
            this.drawPoint(this.end, '#dc3545', 'END');
        }
    }
    
    drawShortestPath(path) {
        // Draw glowing background effect
        this.ctx.shadowColor = '#00ff88';
        this.ctx.shadowBlur = 15;
        this.ctx.strokeStyle = '#00ff88';
        this.ctx.lineWidth = 8;
        this.ctx.globalAlpha = 0.8;
        this.ctx.lineCap = 'round';
        this.ctx.lineJoin = 'round';
        
        this.ctx.beginPath();
        for (let i = 0; i < path.length; i++) {
            const x = path[i].y * this.cellSize + this.cellSize / 2;
            const y = path[i].x * this.cellSize + this.cellSize / 2;
            
            if (i === 0) {
                this.ctx.moveTo(x, y);
            } else {
                this.ctx.lineTo(x, y);
            }
        }
        this.ctx.stroke();
        
        // Draw main path line
        this.ctx.shadowBlur = 0;
        this.ctx.strokeStyle = '#28a745';
        this.ctx.lineWidth = 6;
        this.ctx.globalAlpha = 1;
        
        this.ctx.beginPath();
        for (let i = 0; i < path.length; i++) {
            const x = path[i].y * this.cellSize + this.cellSize / 2;
            const y = path[i].x * this.cellSize + this.cellSize / 2;
            
            if (i === 0) {
                this.ctx.moveTo(x, y);
            } else {
                this.ctx.lineTo(x, y);
            }
        }
        this.ctx.stroke();
        
        // Draw animated dots along the path
        this.ctx.fillStyle = '#ffffff';
        this.ctx.shadowColor = '#28a745';
        this.ctx.shadowBlur = 8;
        
        for (let i = 0; i < path.length; i++) {
            const x = path[i].y * this.cellSize + this.cellSize / 2;
            const y = path[i].x * this.cellSize + this.cellSize / 2;
            
            this.ctx.beginPath();
            this.ctx.arc(x, y, 4, 0, 2 * Math.PI);
            this.ctx.fill();
        }
        
        // Draw direction arrows
        this.ctx.shadowBlur = 0;
        this.ctx.fillStyle = '#28a745';
        this.ctx.strokeStyle = '#ffffff';
        this.ctx.lineWidth = 2;
        
        for (let i = 0; i < path.length - 1; i++) {
            const x1 = path[i].y * this.cellSize + this.cellSize / 2;
            const y1 = path[i].x * this.cellSize + this.cellSize / 2;
            const x2 = path[i + 1].y * this.cellSize + this.cellSize / 2;
            const y2 = path[i + 1].x * this.cellSize + this.cellSize / 2;
            
            // Calculate arrow direction
            const angle = Math.atan2(y2 - y1, x2 - x1);
            const arrowLength = 8;
            const arrowAngle = Math.PI / 6;
            
            // Draw arrow
            this.ctx.beginPath();
            this.ctx.moveTo(x2, y2);
            this.ctx.lineTo(
                x2 - arrowLength * Math.cos(angle - arrowAngle),
                y2 - arrowLength * Math.sin(angle - arrowAngle)
            );
            this.ctx.moveTo(x2, y2);
            this.ctx.lineTo(
                x2 - arrowLength * Math.cos(angle + arrowAngle),
                y2 - arrowLength * Math.sin(angle + arrowAngle)
            );
            this.ctx.stroke();
        }
        
        // Reset shadow and alpha
        this.ctx.shadowBlur = 0;
        this.ctx.globalAlpha = 1;
    }
    
    drawPath(path, color, opacity) {
        this.ctx.strokeStyle = color;
        this.ctx.lineWidth = 4;
        this.ctx.globalAlpha = opacity;
        this.ctx.lineCap = 'round';
        this.ctx.lineJoin = 'round';
        
        this.ctx.beginPath();
        for (let i = 0; i < path.length; i++) {
            const x = path[i].y * this.cellSize + this.cellSize / 2;
            const y = path[i].x * this.cellSize + this.cellSize / 2;
            
            if (i === 0) {
                this.ctx.moveTo(x, y);
            } else {
                this.ctx.lineTo(x, y);
            }
        }
        this.ctx.stroke();
        
        // Draw path points
        this.ctx.fillStyle = color;
        for (let i = 0; i < path.length; i++) {
            const x = path[i].y * this.cellSize + this.cellSize / 2;
            const y = path[i].x * this.cellSize + this.cellSize / 2;
            
            this.ctx.beginPath();
            this.ctx.arc(x, y, 3, 0, 2 * Math.PI);
            this.ctx.fill();
        }
        
        this.ctx.globalAlpha = 1;
    }
    
    drawLandmarks() {
        Object.values(this.landmarks).forEach(landmark => {
            const x = landmark.y * this.cellSize + this.cellSize / 2;
            const y = landmark.x * this.cellSize + this.cellSize / 2;
            
            // Draw landmark icon background
            this.ctx.fillStyle = 'rgba(255, 255, 255, 0.9)';
            this.ctx.fillRect(x - 15, y - 15, 30, 30);
            
            // Draw landmark icon
            this.ctx.font = '16px Arial';
            this.ctx.textAlign = 'center';
            this.ctx.textBaseline = 'middle';
            this.ctx.fillStyle = '#333';
            this.ctx.fillText(landmark.icon, x, y);
            
            // Draw landmark border
            this.ctx.strokeStyle = '#667eea';
            this.ctx.lineWidth = 2;
            this.ctx.strokeRect(x - 15, y - 15, 30, 30);
        });
    }
    
    drawPoint(point, color, label) {
        const x = point.y * this.cellSize + this.cellSize / 2;
        const y = point.x * this.cellSize + this.cellSize / 2;
        
        // Draw point background
        this.ctx.fillStyle = color;
        this.ctx.beginPath();
        this.ctx.arc(x, y, 12, 0, 2 * Math.PI);
        this.ctx.fill();
        
        // Draw point border
        this.ctx.strokeStyle = 'white';
        this.ctx.lineWidth = 3;
        this.ctx.stroke();
        
        // Draw label
        this.ctx.fillStyle = 'white';
        this.ctx.font = 'bold 10px Arial';
        this.ctx.textAlign = 'center';
        this.ctx.textBaseline = 'middle';
        this.ctx.fillText(label, x, y);
    }
    
    playAnimation() {
        if (this.allPaths.length === 0) return;
        
        this.isAnimating = true;
        this.enableAnimationControls();
        
        const path = this.allPaths[this.currentPathIndex];
        const animationElement = document.getElementById('pathAnimation');
        
        animationElement.classList.add('visible');
        
        let step = 0;
        const animate = () => {
            if (!this.isAnimating || step >= path.length) {
                this.isAnimating = false;
                this.enableAnimationControls();
                return;
            }
            
            const point = path[step];
            const x = point.y * this.cellSize + this.cellSize / 2;
            const y = point.x * this.cellSize + this.cellSize / 2;
            
            animationElement.style.left = `${x - 10}px`;
            animationElement.style.top = `${y - 10}px`;
            
            step++;
            setTimeout(animate, 1000 / this.animationSpeed);
        };
        
        animate();
    }
    
    pauseAnimation() {
        this.isAnimating = false;
        this.enableAnimationControls();
    }
    
    stopAnimation() {
        this.isAnimating = false;
        const animationElement = document.getElementById('pathAnimation');
        animationElement.classList.remove('visible');
        this.enableAnimationControls();
    }
    
    enableAnimationControls() {
        const playBtn = document.getElementById('playAnimation');
        const pauseBtn = document.getElementById('pauseAnimation');
        const stopBtn = document.getElementById('stopAnimation');
        
        const hasPaths = this.allPaths.length > 0;
        
        playBtn.disabled = !hasPaths || this.isAnimating;
        pauseBtn.disabled = !hasPaths || !this.isAnimating;
        stopBtn.disabled = !hasPaths;
    }
    
    updatePathInfo() {
        document.getElementById('totalPaths').textContent = this.allPaths.length || '-';
        
        if (this.allPaths.length > 0) {
            const shortestPath = this.allPaths.reduce((shortest, current) => 
                current.length < shortest.length ? current : shortest
            );
            const shortestLength = shortestPath.length - 1;
            
            document.getElementById('shortestPath').innerHTML = 
                `<span class="shortest-path-indicator">${shortestLength} steps</span>`;
            document.getElementById('currentPath').textContent = `${this.currentPathIndex + 1} of ${this.allPaths.length}`;
            
            // Add visual indicator for shortest path
            this.addShortestPathIndicator();
        } else {
            document.getElementById('shortestPath').textContent = '-';
            document.getElementById('currentPath').textContent = '-';
        }
    }
    
    addShortestPathIndicator() {
        // Remove existing indicator
        const existingIndicator = document.querySelector('.shortest-path-indicator');
        if (existingIndicator) {
            existingIndicator.classList.remove('pulse');
        }
        
        // Add pulsing animation to shortest path indicator
        setTimeout(() => {
            const indicator = document.querySelector('.shortest-path-indicator');
            if (indicator) {
                indicator.classList.add('pulse');
            }
        }, 100);
    }
    
    reset() {
        this.allPaths = [];
        this.currentPathIndex = 0;
        this.isAnimating = false;
        this.stopAnimation();
        
        // Reset selection
        this.start = null;
        this.end = null;
        this.selectionMode = null;
        this.isStartSelected = false;
        this.isEndSelected = false;
        
        // Reset UI
        document.getElementById('selectStartBtn').classList.remove('active');
        document.getElementById('selectEndBtn').classList.remove('active');
        document.getElementById('findPathBtn').disabled = true;
        this.canvas.style.cursor = 'default';
        
        // Reset status displays
        document.getElementById('startStatus').textContent = 'Not Selected';
        document.getElementById('startStatus').classList.remove('selected');
        document.getElementById('endStatus').textContent = 'Not Selected';
        document.getElementById('endStatus').classList.remove('selected');
        document.getElementById('readyStatus').textContent = '❌';
        document.getElementById('readyStatus').classList.remove('ready');
        
        // Reset instructions
        document.getElementById('selectionInstructions').innerHTML = 
            '<i class="fas fa-mouse-pointer"></i><span>Click "Select Start" or "Select End" to begin, then click on the map</span>';
        
        // Reset location selection
        document.querySelectorAll('.location-item').forEach(item => {
            item.classList.remove('active');
        });
        
        this.drawMap();
        this.updatePathInfo();
        this.enableAnimationControls();
        
        this.showNotification('Map reset successfully');
    }
    
    showLoading(show) {
        const overlay = document.getElementById('loadingOverlay');
        if (show) {
            overlay.classList.add('visible');
        } else {
            overlay.classList.remove('visible');
        }
    }
    
    showNotification(message, type = 'success') {
        const notification = document.getElementById('notification');
        const text = document.getElementById('notificationText');
        
        text.textContent = message;
        
        // Update notification color based on type
        if (type === 'error') {
            notification.style.background = 'linear-gradient(135deg, #dc3545, #c82333)';
        } else if (type === 'warning') {
            notification.style.background = 'linear-gradient(135deg, #ffc107, #e0a800)';
        } else if (type === 'info') {
            notification.style.background = 'linear-gradient(135deg, #17a2b8, #138496)';
        } else {
            notification.style.background = 'linear-gradient(135deg, #28a745, #20c997)';
        }
        
        notification.classList.add('visible');
        
        setTimeout(() => {
            notification.classList.remove('visible');
        }, 3000);
    }
}

// Initialize the application when DOM is loaded
document.addEventListener('DOMContentLoaded', () => {
    new CampusNavigator();
});

// Add some utility functions for enhanced interactivity
window.CampusNavigatorUtils = {
    // Function to export current map as image
    exportMap: function() {
        const canvas = document.getElementById('campusMap');
        const link = document.createElement('a');
        link.download = 'campus-map.png';
        link.href = canvas.toDataURL();
        link.click();
    },
    
    // Function to generate random campus layout
    generateRandomCampus: function(size = 10) {
        const campus = [];
        for (let i = 0; i < size; i++) {
            campus[i] = [];
            for (let j = 0; j < size; j++) {
                campus[i][j] = Math.random() > 0.3 ? 1 : 0;
            }
        }
        return campus;
    },
    
    // Function to calculate path distance
    calculatePathDistance: function(path) {
        let distance = 0;
        for (let i = 1; i < path.length; i++) {
            const dx = path[i].x - path[i-1].x;
            const dy = path[i].y - path[i-1].y;
            distance += Math.sqrt(dx*dx + dy*dy);
        }
        return distance;
    }
};
