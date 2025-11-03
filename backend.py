"""
Campus Navigation Path Finder - Python Backend
Flask API for handling pathfinding requests
"""

from flask import Flask, request, jsonify
from flask_cors import CORS
from typing import List, Tuple, Dict

app = Flask(__name__)
CORS(app)  # Enable CORS for frontend communication

# Campus layout (1 = walkable, 0 = blocked)
CAMPUS = [
    [1, 0, 1, 0, 0, 0, 1, 1, 1, 1],
    [1, 0, 1, 0, 1, 1, 1, 0, 0, 1],
    [1, 0, 1, 0, 1, 0, 1, 1, 0, 1],
    [1, 1, 1, 1, 1, 0, 1, 1, 1, 1],
    [0, 0, 0, 1, 0, 0, 1, 0, 0, 1],
    [1, 1, 1, 1, 1, 1, 1, 1, 1, 1],
    [1, 0, 0, 0, 0, 1, 0, 0, 0, 1],
    [1, 1, 1, 1, 1, 1, 1, 1, 1, 1],
    [1, 0, 0, 1, 0, 0, 0, 1, 0, 0],
    [1, 1, 1, 1, 1, 1, 1, 1, 1, 1]
]

# Campus landmarks
LANDMARKS = {
    'main-gate': {'x': 0, 'y': 0, 'name': 'Main Gate', 'icon': '🚪'},
    'library': {'x': 9, 'y': 9, 'name': 'Library', 'icon': '📚'},
    'cafeteria': {'x': 2, 'y': 3, 'name': 'Cafeteria', 'icon': '🍽️'},
    'gym': {'x': 5, 'y': 5, 'name': 'Gymnasium', 'icon': '🏋️'},
    'lab': {'x': 7, 'y': 2, 'name': 'Computer Lab', 'icon': '💻'},
    'auditorium': {'x': 3, 'y': 7, 'name': 'Auditorium', 'icon': '🎭'}
}


class PathFinder:
    """Pathfinding using backtracking algorithm"""
    
    def __init__(self, campus: List[List[int]]):
        self.campus = campus
        self.n = len(campus)
        self.m = len(campus[0]) if campus else 0
        self.directions = [(0, 1), (1, 0), (0, -1), (-1, 0)]  # right, down, left, up
    
    def is_valid(self, x: int, y: int, visited: List[List[bool]]) -> bool:
        """Check if cell is valid and not visited"""
        return (0 <= x < self.n and 
                0 <= y < self.m and 
                self.campus[x][y] == 1 and 
                not visited[x][y])
    
    def backtrack(self, x: int, y: int, end: Dict[str, int], 
                  visited: List[List[bool]], path: List[Dict[str, int]], 
                  all_paths: List[List[Dict[str, int]]]) -> None:
        """
        Backtracking algorithm to find all paths from start to end
        
        Args:
            x, y: Current position
            end: End coordinates
            visited: 2D array tracking visited cells
            path: Current path being explored
            all_paths: List to store all found paths
        """
        # Base case: reached destination
        if x == end['x'] and y == end['y']:
            all_paths.append(path.copy())
            return
        
        # Try all four directions
        for dx, dy in self.directions:
            nx, ny = x + dx, y + dy
            
            if self.is_valid(nx, ny, visited):
                # Mark as visited and add to path
                visited[nx][ny] = True
                path.append({'x': nx, 'y': ny})
                
                # Recursively explore
                self.backtrack(nx, ny, end, visited, path, all_paths)
                
                # Backtrack: remove from path and unmark
                path.pop()
                visited[nx][ny] = False
    
    def find_all_paths(self, start: Dict[str, int], end: Dict[str, int]) -> List[List[Dict[str, int]]]:
        """
        Find all paths from start to end using backtracking
        
        Args:
            start: Starting coordinates {'x': int, 'y': int}
            end: Ending coordinates {'x': int, 'y': int}
            
        Returns:
            List of all paths, where each path is a list of coordinate dicts
        """
        # Validate inputs
        if not self.is_valid(start['x'], start['y'], [[False] * self.m for _ in range(self.n)]):
            return []
        if not self.is_valid(end['x'], end['y'], [[False] * self.m for _ in range(self.n)]):
            return []
        
        # Initialize visited array and path
        visited = [[False] * self.m for _ in range(self.n)]
        visited[start['x']][start['y']] = True
        path = [{'x': start['x'], 'y': start['y']}]
        all_paths = []
        
        # Start backtracking
        self.backtrack(start['x'], start['y'], end, visited, path, all_paths)
        
        return all_paths


# Initialize path finder
path_finder = PathFinder(CAMPUS)


@app.route('/api/campus', methods=['GET'])
def get_campus():
    """Get campus layout and landmarks"""
    return jsonify({
        'campus': CAMPUS,
        'landmarks': LANDMARKS
    })


@app.route('/api/landmarks', methods=['GET'])
def get_landmarks():
    """Get all campus landmarks"""
    return jsonify(LANDMARKS)


@app.route('/api/pathfind', methods=['POST'])
def find_paths():
    """
    Find all paths between start and end points
    
    Request body:
    {
        "start": {"x": int, "y": int},
        "end": {"x": int, "y": int}
    }
    
    Response:
    {
        "paths": [[{"x": int, "y": int}, ...], ...],
        "total": int,
        "shortest_length": int
    }
    """
    try:
        data = request.get_json()
        
        # Validate request
        if not data:
            return jsonify({'error': 'No data provided'}), 400
        
        start = data.get('start')
        end = data.get('end')
        
        if not start or not end:
            return jsonify({'error': 'Start and end coordinates required'}), 400
        
        if 'x' not in start or 'y' not in start:
            return jsonify({'error': 'Invalid start coordinates'}), 400
        
        if 'x' not in end or 'y' not in end:
            return jsonify({'error': 'Invalid end coordinates'}), 400
        
        # Find all paths
        all_paths = path_finder.find_all_paths(start, end)
        
        # Calculate shortest path length
        shortest_length = min(len(path) - 1 for path in all_paths) if all_paths else 0
        
        return jsonify({
            'paths': all_paths,
            'total': len(all_paths),
            'shortest_length': shortest_length
        })
    
    except Exception as e:
        return jsonify({'error': str(e)}), 500


@app.route('/api/health', methods=['GET'])
def health_check():
    """Health check endpoint"""
    return jsonify({'status': 'healthy', 'message': 'Campus Navigation API is running'})


@app.route('/', methods=['GET'])
def index():
    """API information"""
    return jsonify({
        'name': 'Campus Navigation Path Finder API',
        'version': '1.0.0',
        'endpoints': {
            'GET /api/campus': 'Get campus layout and landmarks',
            'GET /api/landmarks': 'Get all campus landmarks',
            'POST /api/pathfind': 'Find paths between two points',
            'GET /api/health': 'Health check'
        }
    })


if __name__ == '__main__':
    print("=" * 60)
    print("Campus Navigation Path Finder - Python Backend")
    print("=" * 60)
    print("Server starting on http://localhost:5000")
    print("API Documentation: http://localhost:5000/")
    print("=" * 60)
    app.run(debug=True, port=5000, host='0.0.0.0')

