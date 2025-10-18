/* GLOBAL CONSTANTS AND VARIABLES */

/* assignment specific globals */
const WIN_Z = 0;  // default graphics window z coord in world space
const WIN_LEFT = 0; const WIN_RIGHT = 1;  // default left and right x coords in world space
const WIN_BOTTOM = 0; const WIN_TOP = 1;  // default top and bottom y coords in world space
const INPUT_TRIANGLES_URL = "https://ncsucgclass.github.io/prog3/triangles2.json"; // triangles file loc
const INPUT_ELLIPSOIDS_URL = "https://ncsucgclass.github.io/prog3/ellipsoids.json";
//const INPUT_SPHERES_URL = "https://ncsucgclass.github.io/prog3/spheres.json"; // spheres file loc
var Eye = new vec4.fromValues(0.5,0.5,-0.5,1.0); // default eye position in world space

// View and projection matrices
var viewMatrix = mat4.create();
var projectionMatrix = mat4.create();
var mvpMatrix = mat4.create();
var modelMatrix = mat4.create();
var normalMatrix = mat3.create();

// Light properties
var lightPosition = vec3.fromValues(-0.5, 1.5, -0.5); // white light at (-0.5, 1.5, -0.5)
var lightColor = vec3.fromValues(1.0, 1.0, 1.0); // white light

// View control variables
var eye = vec3.fromValues(0.5, 0.5, -0.5); // current eye position
var lookAt = vec3.fromValues(0, 0, 1); // current look at point (as specified)
var up = vec3.fromValues(0, 1, 0); // current up vector
var viewSpeed = 0.05; // translation speed
var rotationSpeed = 0.05; // rotation speed in radians
var keysPressed = {}; // track which keys are currently pressed

// Model selection variables
var selectedTriangleSet = -1; // -1 means no selection
var triangleSetTransforms = []; // array of transform matrices for each triangle set
var highlightScale = 1.2; // 20% scaling for highlighting

// Model transformation variables
var selectedModelTranslation = vec3.fromValues(0, 0, 0); // translation for selected model
var selectedModelRotation = vec3.fromValues(0, 0, 0); // rotation angles for selected model (x, y, z)
// Matrix Digital Rain effect variables
var matrixMode = false;
var matrixTime = 0;
var matrixDrops = [];
var matrixTransforms = [];
var matrixColors = [];
var matrixSpeed = 0.02;
var matrixDensity = 50;
var matrixWidth = 20;
var matrixHeight = 30;



/* webgl globals */
var gl = null; // the all powerful gl object. It's all here folks!
var program = null; // the shader program
var vertexBuffer; // this contains vertex coordinates in triples
var triangleBuffer; // this contains indices into vertexBuffer in triples
var triBufferSize; // the number of indices in the triangle buffer
var altPosition; // flag indicating whether to alter vertex positions
var vertexPositionAttrib; // where to put position for vertex shader
var altPositionUniform; // where to put altPosition flag for vertex shader

// Triangle data storage
var triangleData = []; // stores all triangle data from JSON
var vertexCount = 0; // total number of vertices
var triangleCount = 0; // total number of triangles

// Shader uniforms and attributes
var mvpMatrixUniform; // MVP matrix uniform location
var normalBuffer; // buffer for vertex normals
var vertexNormalAttrib; // vertex normal attribute location
var ambientBuffer; // buffer for ambient colors
var vertexAmbientAttrib; // vertex ambient attribute location
var diffuseBuffer; // buffer for diffuse colors
var vertexDiffuseAttrib; // vertex diffuse attribute location
var specularBuffer; // buffer for specular colors
var vertexSpecularAttrib; // vertex specular attribute location
var shininessBuffer; // buffer for shininess values
var vertexShininessAttrib; // vertex shininess attribute location

// Lighting uniforms
var lightPositionUniform; // light position uniform
var lightColorUniform; // light color uniform
var eyePositionUniform; // eye position uniform
var modelMatrixUniform; // model matrix uniform
var normalMatrixUniform; // normal matrix uniform
var transformMatrixUniform; // per-triangle-set transform matrix uniform


// ASSIGNMENT HELPER FUNCTIONS

// Keyboard event handlers
function handleKeyDown(event) {
    keysPressed[event.key] = true;
}

function handleKeyUp(event) {
    keysPressed[event.key] = false;
}

// Update view based on pressed keys
function updateView() {
    var viewDir = vec3.create();
    var rightDir = vec3.create();
    var upDir = vec3.create();
    
    // Calculate view direction (from eye to lookAt)
    vec3.subtract(viewDir, lookAt, eye);
    vec3.normalize(viewDir, viewDir);
    
    // Calculate right direction (cross product of view and up)
    vec3.cross(rightDir, viewDir, up);
    vec3.normalize(rightDir, rightDir);
    
    // Calculate up direction (cross product of right and view)
    vec3.cross(upDir, rightDir, viewDir);
    vec3.normalize(upDir, upDir);
    
    // Translation controls (lowercase)
    if (keysPressed['a']) {
        // Move left along view X (right direction)
        vec3.scaleAndAdd(eye, eye, rightDir, -viewSpeed);
        vec3.scaleAndAdd(lookAt, lookAt, rightDir, -viewSpeed);
    }
    if (keysPressed['d']) {
        // Move right along view X (right direction)
        vec3.scaleAndAdd(eye, eye, rightDir, viewSpeed);
        vec3.scaleAndAdd(lookAt, lookAt, rightDir, viewSpeed);
    }
    if (keysPressed['w']) {
        // Move forward along view Z (view direction)
        vec3.scaleAndAdd(eye, eye, viewDir, viewSpeed);
        vec3.scaleAndAdd(lookAt, lookAt, viewDir, viewSpeed);
    }
    if (keysPressed['s']) {
        // Move backward along view Z (opposite view direction)
        vec3.scaleAndAdd(eye, eye, viewDir, -viewSpeed);
        vec3.scaleAndAdd(lookAt, lookAt, viewDir, -viewSpeed);
    }
    if (keysPressed['q']) {
        // Move up along view Y (up direction)
        vec3.scaleAndAdd(eye, eye, upDir, viewSpeed);
        vec3.scaleAndAdd(lookAt, lookAt, upDir, viewSpeed);
    }
    if (keysPressed['e']) {
        // Move down along view Y (opposite up direction)
        vec3.scaleAndAdd(eye, eye, upDir, -viewSpeed);
        vec3.scaleAndAdd(lookAt, lookAt, upDir, -viewSpeed);
    }
    
    // Rotation controls (uppercase)
    if (keysPressed['A']) {
        // Rotate left around view Y (yaw)
        rotateViewY(-rotationSpeed);
    }
    if (keysPressed['D']) {
        // Rotate right around view Y (yaw)
        rotateViewY(rotationSpeed);
    }
    if (keysPressed['W']) {
        // Rotate forward around view X (pitch)
        rotateViewX(-rotationSpeed);
    }
    if (keysPressed['S']) {
        // Rotate backward around view X (pitch)
        rotateViewX(rotationSpeed);
    }
    
    // Model selection controls
    if (keysPressed['ArrowLeft']) {
        selectPreviousTriangleSet();
        keysPressed['ArrowLeft'] = false; // prevent continuous selection
    }
    if (keysPressed['ArrowRight']) {
        selectNextTriangleSet();
        keysPressed['ArrowRight'] = false; // prevent continuous selection
    }
    if (keysPressed[' ']) {
        deselectTriangleSet();
        keysPressed[' '] = false; // prevent continuous deselection
    }
    
    // Model transformation controls (only work when a model is selected)
    if (selectedTriangleSet >= 0) {
        // Translation controls (lowercase)
        if (keysPressed['k']) {
            translateSelectedModel('left', transformSpeed);
        }
        if (keysPressed[';']) {
            translateSelectedModel('right', transformSpeed);
        }
        if (keysPressed['o']) {
            translateSelectedModel('forward', transformSpeed);
        }
        if (keysPressed['l']) {
            translateSelectedModel('backward', transformSpeed);
        }
        if (keysPressed['i']) {
            translateSelectedModel('up', transformSpeed);
        }
        if (keysPressed['p']) {
            translateSelectedModel('down', transformSpeed);
        }
        
        // Rotation controls (uppercase)
        if (keysPressed['K']) {
            rotateSelectedModel('y', -rotationTransformSpeed); // left around Y
        }
        if (keysPressed[':']) {
            rotateSelectedModel('y', rotationTransformSpeed); // right around Y
        }
        if (keysPressed['O']) {
            rotateSelectedModel('x', -rotationTransformSpeed); // forward around X
        }
        if (keysPressed['L']) {
            rotateSelectedModel('x', rotationTransformSpeed); // backward around X
        }
        if (keysPressed['I']) {
            rotateSelectedModel('z', rotationTransformSpeed); // clockwise around Z
        }
        if (keysPressed['P']) {
            rotateSelectedModel('z', -rotationTransformSpeed); // counterclockwise around Z
        }
    }
    
    // Matrix Digital Rain mode toggle
    if (keysPressed['!']) {
        toggleMatrixMode();
        keysPressed['!'] = false; // prevent continuous toggling
    }
}

// Rotate view around Y axis (yaw)
function rotateViewY(angle) {
    var viewDir = vec3.create();
    vec3.subtract(viewDir, lookAt, eye);
    
    // Create rotation matrix around Y axis
    var rotationMatrix = mat4.create();
    mat4.rotateY(rotationMatrix, rotationMatrix, angle);
    
    // Rotate view direction
    var rotatedViewDir = vec3.create();
    vec3.transformMat4(rotatedViewDir, viewDir, rotationMatrix);
    
    // Update lookAt point
    vec3.add(lookAt, eye, rotatedViewDir);
}

// Rotate view around X axis (pitch)
function rotateViewX(angle) {
    var viewDir = vec3.create();
    vec3.subtract(viewDir, lookAt, eye);
    
    // Create rotation matrix around X axis
    var rotationMatrix = mat4.create();
    mat4.rotateX(rotationMatrix, rotationMatrix, angle);
    
    // Rotate view direction
    var rotatedViewDir = vec3.create();
    vec3.transformMat4(rotatedViewDir, viewDir, rotationMatrix);
    
    // Update lookAt point
    vec3.add(lookAt, eye, rotatedViewDir);
}

// Model selection functions
function selectNextTriangleSet() {
    if (triangleData.length === 0) return;
    
    // Remove highlighting from current selection
    if (selectedTriangleSet >= 0) {
        mat4.identity(triangleSetTransforms[selectedTriangleSet]);
    }
    
    // Reset transformation state
    vec3.set(selectedModelTranslation, 0, 0, 0);
    vec3.set(selectedModelRotation, 0, 0, 0);
    
    // Select next triangle set
    selectedTriangleSet = (selectedTriangleSet + 1) % triangleData.length;
    
    // Apply highlighting to new selection
    updateSelectedModelTransform();
}

function selectPreviousTriangleSet() {
    if (triangleData.length === 0) return;
    
    // Remove highlighting from current selection
    if (selectedTriangleSet >= 0) {
        mat4.identity(triangleSetTransforms[selectedTriangleSet]);
    }
    
    // Reset transformation state
    vec3.set(selectedModelTranslation, 0, 0, 0);
    vec3.set(selectedModelRotation, 0, 0, 0);
    
    // Select previous triangle set
    selectedTriangleSet = selectedTriangleSet <= 0 ? triangleData.length - 1 : selectedTriangleSet - 1;
    
    // Apply highlighting to new selection
    updateSelectedModelTransform();
}

function deselectTriangleSet() {
    // Remove highlighting from current selection
    if (selectedTriangleSet >= 0) {
        mat4.identity(triangleSetTransforms[selectedTriangleSet]);
        selectedTriangleSet = -1;
    }
    
    // Reset transformation state
    vec3.set(selectedModelTranslation, 0, 0, 0);
    vec3.set(selectedModelRotation, 0, 0, 0);
}

function initializeTriangleSetTransforms() {
    triangleSetTransforms = [];
    for (var i = 0; i < triangleData.length; i++) {
        triangleSetTransforms.push(mat4.create()); // identity matrix
    }
}

// Model transformation functions
function updateSelectedModelTransform() {
    if (selectedTriangleSet < 0) return;
    
    var transform = triangleSetTransforms[selectedTriangleSet];
    
    // Reset to identity matrix
    mat4.identity(transform);
    
    // Apply transformations in order: Scale -> Rotate -> Translate
    // 1. Scale (highlighting)
    mat4.scale(transform, transform, vec3.fromValues(highlightScale, highlightScale, highlightScale));
    
    // 2. Rotate around X, Y, Z axes
    mat4.rotateX(transform, transform, selectedModelRotation[0]);
    mat4.rotateY(transform, transform, selectedModelRotation[1]);
    mat4.rotateZ(transform, transform, selectedModelRotation[2]);
    
    // 3. Translate
    mat4.translate(transform, transform, selectedModelTranslation);
}

function translateSelectedModel(direction, amount) {
    if (selectedTriangleSet < 0) return;
    
    var viewDir = vec3.create();
    var rightDir = vec3.create();
    var upDir = vec3.create();
    
    // Calculate view directions
    vec3.subtract(viewDir, lookAt, eye);
    vec3.normalize(viewDir, viewDir);
    
    vec3.cross(rightDir, viewDir, up);
    vec3.normalize(rightDir, rightDir);
    
    vec3.cross(upDir, rightDir, viewDir);
    vec3.normalize(upDir, upDir);
    
    // Apply translation based on direction
    if (direction === 'left') {
        vec3.scaleAndAdd(selectedModelTranslation, selectedModelTranslation, rightDir, -amount);
    } else if (direction === 'right') {
        vec3.scaleAndAdd(selectedModelTranslation, selectedModelTranslation, rightDir, amount);
    } else if (direction === 'forward') {
        vec3.scaleAndAdd(selectedModelTranslation, selectedModelTranslation, viewDir, amount);
    } else if (direction === 'backward') {
        vec3.scaleAndAdd(selectedModelTranslation, selectedModelTranslation, viewDir, -amount);
    } else if (direction === 'up') {
        vec3.scaleAndAdd(selectedModelTranslation, selectedModelTranslation, upDir, amount);
    } else if (direction === 'down') {
        vec3.scaleAndAdd(selectedModelTranslation, selectedModelTranslation, upDir, -amount);
    }
    
    updateSelectedModelTransform();
}

function rotateSelectedModel(axis, angle) {
    if (selectedTriangleSet < 0) return;
    
    if (axis === 'x') {
        selectedModelRotation[0] += angle;
    } else if (axis === 'y') {
        selectedModelRotation[1] += angle;
    } else if (axis === 'z') {
        selectedModelRotation[2] += angle;
    }
    
    updateSelectedModelTransform();
}


// Matrix Digital Rain effect functions
function toggleMatrixMode() {
    matrixMode = !matrixMode;
    
    if (matrixMode) {
        initializeMatrixEffect();
        console.log("Entering Matrix Digital Rain mode!");
    } else {
        var originalTriangles = getJSONFile(INPUT_TRIANGLES_URL, "original triangles");
        if (originalTriangles != String.null) {
            triangleData = originalTriangles;
            loadTriangles();
            console.log("Exiting Matrix Digital Rain mode - restored original triangles!");
        } else {
            console.log("Failed to load original triangles!");
        }
    }
}

function initializeMatrixEffect() {
    matrixTime = 0;
    matrixDrops = [];
    matrixTransforms = [];
    matrixColors = [];
    
    for (var i = 0; i < matrixDensity; i++) {
        var drop = {
            x: Math.random() * matrixWidth,
            y: Math.random() * matrixHeight,
            speed: matrixSpeed + Math.random() * matrixSpeed * 0.5,
            length: Math.random() * 10 + 5,
            brightness: Math.random(),
            age: Math.random() * 100
        };
        matrixDrops.push(drop);
        
        var transform = mat4.create();
        matrixTransforms.push(transform);
        
        var color = [0, 0, 0, 1];
        matrixColors.push(color);
    }
}

function updateMatrixEffect() {
    if (!matrixMode) return;
    
    matrixTime += 0.016;
    
    for (var i = 0; i < matrixDrops.length; i++) {
        var drop = matrixDrops[i];
        
        drop.y -= drop.speed;
        drop.age += 0.016;
        
        if (drop.y < -5) {
            drop.y = matrixHeight + Math.random() * 10;
            drop.x = Math.random() * matrixWidth;
            drop.speed = matrixSpeed + Math.random() * matrixSpeed * 0.5;
            drop.length = Math.random() * 10 + 5;
            drop.brightness = Math.random();
            drop.age = 0;
        }
        
        var transform = matrixTransforms[i];
        mat4.identity(transform);
        
        var x = (drop.x / matrixWidth) * 2 - 1;
        var y = (drop.y / matrixHeight) * 2 - 1;
        var z = 0.5 + Math.sin(drop.age * 2) * 0.1;
        
        mat4.translate(transform, transform, vec3.fromValues(x, y, z));
        
        var scale = 0.02 + drop.brightness * 0.03;
        mat4.scale(transform, transform, vec3.fromValues(scale, scale * drop.length, scale));
        
        mat4.rotateZ(transform, transform, drop.age * 0.5);
        
        var color = matrixColors[i];
        var greenIntensity = drop.brightness * (1.0 - drop.age * 0.01);
        greenIntensity = Math.max(0, Math.min(1, greenIntensity));
        
        color[0] = greenIntensity * 0.1;
        color[1] = greenIntensity * 1.5;
        color[2] = greenIntensity * 0.3;
        color[3] = 1.0;
    }
}

function createMatrixTriangles() {
    var vertices = [];
    var normals = [];
    var triangles = [];
    
    for (var i = 0; i < matrixDrops.length; i++) {
        var baseIndex = i * 3;
        
        vertices.push([0, 0, 0]);
        vertices.push([-0.5, 1, 0]);
        vertices.push([0.5, 1, 0]);
        
        normals.push([0, 0, 1]);
        normals.push([0, 0, 1]);
        normals.push([0, 0, 1]);
        
        triangles.push([baseIndex, baseIndex + 1, baseIndex + 2]);
    }
    
    return {
        vertices: vertices,
        normals: normals,
        triangles: triangles
    };
}

// Set up view and projection matrices
function setupMatrices() {
    // Set up view matrix using current eye, lookAt, and up vectors
    mat4.lookAt(viewMatrix, eye, lookAt, up);
    
    // Set up projection matrix
    // Window is 1x1 square at distance 0.5 from eye, centered at (0.5, 0.5, 0)
    var fovy = Math.atan(0.5 / 0.5) * 2; // field of view in y direction
    var aspect = 1.0; // 1x1 square
    var near = 0.1;
    var far = 10.0;
    
    mat4.perspective(projectionMatrix, fovy, aspect, near, far);
    
    // Set up model matrix (identity for now)
    mat4.identity(modelMatrix);
    
    // Set up normal matrix (inverse transpose of model matrix)
    mat3.normalFromMat4(normalMatrix, modelMatrix);
    
    // Combine matrices
    mat4.multiply(mvpMatrix, projectionMatrix, viewMatrix);
    mat4.multiply(mvpMatrix, mvpMatrix, modelMatrix);
}

// get the JSON file from the passed URL
function getJSONFile(url,descr) {
    try {
        if ((typeof(url) !== "string") || (typeof(descr) !== "string"))
            throw "getJSONFile: parameter not a string";
        else {
            var httpReq = new XMLHttpRequest(); // a new http request
            httpReq.open("GET",url,false); // init the request
            httpReq.send(null); // send the request
            var startTime = Date.now();
            while ((httpReq.status !== 200) && (httpReq.readyState !== XMLHttpRequest.DONE)) {
                if ((Date.now()-startTime) > 3000)
                    break;
            } // until its loaded or we time out after three seconds
            if ((httpReq.status !== 200) || (httpReq.readyState !== XMLHttpRequest.DONE))
                throw "Unable to open "+descr+" file!";
            else
                return JSON.parse(httpReq.response); 
        } // end if good params
    } // end try    
    
    catch(e) {
        console.log(e);
        return(String.null);
    }
} // end get input spheres

// set up the webGL environment
function setupWebGL() {

    // Get the canvas and context
    var canvas = document.getElementById("myWebGLCanvas"); // create a js canvas
    gl = canvas.getContext("webgl"); // get a webgl object from it
    
    try {
      if (gl == null) {
        throw "unable to create gl context -- is your browser gl ready?";
      } else {
        gl.clearColor(0.0, 0.0, 0.0, 1.0); // use black when we clear the frame buffer
        gl.clearDepth(1.0); // use max when we clear the depth buffer
        gl.enable(gl.DEPTH_TEST); // use hidden surface removal (with zbuffering)
      }
    } // end try
    
    catch(e) {
      console.log(e);
    } // end catch
 
} // end setupWebGL

// read triangles in, load them into webgl buffers
function loadTriangles() {
    var inputTriangles = getJSONFile(INPUT_TRIANGLES_URL,"triangles");
    if (inputTriangles != String.null) { 
        triangleData = inputTriangles; // store the triangle data
        
        var coordArray = []; // 1D array of vertex coords for WebGL
        var normalArray = []; // 1D array of normals for each vertex
        var ambientArray = []; // 1D array of ambient colors
        var diffuseArray = []; // 1D array of diffuse colors
        var specularArray = []; // 1D array of specular colors
        var shininessArray = []; // 1D array of shininess values
        
        for (var whichSet=0; whichSet<inputTriangles.length; whichSet++) {
            var triangleSet = inputTriangles[whichSet];
            var material = triangleSet.material;
            
            // Add vertices, normals, and materials to arrays
            for (var whichVert=0; whichVert<triangleSet.vertices.length; whichVert++){
                coordArray = coordArray.concat(triangleSet.vertices[whichVert]);
                normalArray = normalArray.concat(triangleSet.normals[whichVert]);
                ambientArray = ambientArray.concat(material.ambient);
                diffuseArray = diffuseArray.concat(material.diffuse);
                specularArray = specularArray.concat(material.specular);
                shininessArray.push(material.n);
            }
        }
        
        vertexCount = coordArray.length / 3;
        
        // send the vertex coords to webGL
        vertexBuffer = gl.createBuffer();
        gl.bindBuffer(gl.ARRAY_BUFFER, vertexBuffer);
        gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(coordArray), gl.STATIC_DRAW);
        
        // send the normals to webGL
        normalBuffer = gl.createBuffer();
        gl.bindBuffer(gl.ARRAY_BUFFER, normalBuffer);
        gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(normalArray), gl.STATIC_DRAW);
        
        // send the ambient colors to webGL
        ambientBuffer = gl.createBuffer();
        gl.bindBuffer(gl.ARRAY_BUFFER, ambientBuffer);
        gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(ambientArray), gl.STATIC_DRAW);
        
        // send the diffuse colors to webGL
        diffuseBuffer = gl.createBuffer();
        gl.bindBuffer(gl.ARRAY_BUFFER, diffuseBuffer);
        gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(diffuseArray), gl.STATIC_DRAW);
        
        // send the specular colors to webGL
        specularBuffer = gl.createBuffer();
        gl.bindBuffer(gl.ARRAY_BUFFER, specularBuffer);
        gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(specularArray), gl.STATIC_DRAW);
        
        // send the shininess values to webGL
        shininessBuffer = gl.createBuffer();
        gl.bindBuffer(gl.ARRAY_BUFFER, shininessBuffer);
        gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(shininessArray), gl.STATIC_DRAW);
        
        // Initialize transform matrices for each triangle set
        initializeTriangleSetTransforms();
        
    } // end if triangles found
} // end load triangles

// setup the webGL shaders
function setupShaders() {
    
    // define fragment shader in essl using es6 template strings
    var fShaderCode = `
        precision mediump float;
        
        varying vec3 vPosition;
        varying vec3 vNormal;
        varying vec3 vAmbient;
        varying vec3 vDiffuse;
        varying vec3 vSpecular;
        varying float vShininess;
        
        uniform vec3 lightPosition;
        uniform vec3 lightColor;
        uniform vec3 eyePosition;
        uniform vec3 uAmbient;
        uniform vec3 uDiffuse;
        uniform vec3 uSpecular;
        uniform float uShininess;
        uniform bool useUniformColors;
        
        void main(void) {
            // Normalize interpolated normal
            vec3 normal = normalize(vNormal);
            
            // Calculate light direction
            vec3 lightDir = normalize(lightPosition - vPosition);
            
            // Calculate view direction
            vec3 viewDir = normalize(eyePosition - vPosition);
            
            // Calculate halfway vector for Blinn-Phong
            vec3 halfDir = normalize(lightDir + viewDir);
            
            // Ambient component
            vec3 ambient;
            vec3 diffuse;
            vec3 specular;
            float shininess;
            
            if (useUniformColors) {
                // Use uniform colors for matrix effect
                ambient = uAmbient * lightColor;
                diffuse = uDiffuse * lightColor * max(dot(normal, lightDir), 0.0);
                specular = uSpecular * lightColor * pow(max(dot(normal, halfDir), 0.0), uShininess);
            } else {
                // Use vertex colors for normal triangles
                ambient = vAmbient * lightColor;
                diffuse = vDiffuse * lightColor * max(dot(normal, lightDir), 0.0);
                specular = vSpecular * lightColor * pow(max(dot(normal, halfDir), 0.0), vShininess);
            }
            
            // Final color
            vec3 finalColor = ambient + diffuse + specular;
            gl_FragColor = vec4(finalColor, 1.0);
        }
    `;
    
    // define vertex shader in essl using es6 template strings
    var vShaderCode = `
        attribute vec3 vertexPosition;
        attribute vec3 vertexNormal;
        attribute vec3 vertexAmbient;
        attribute vec3 vertexDiffuse;
        attribute vec3 vertexSpecular;
        attribute float vertexShininess;
        
        uniform mat4 mvpMatrix;
        uniform mat4 modelMatrix;
        uniform mat3 normalMatrix;
        uniform mat4 transformMatrix;
        
        varying vec3 vPosition;
        varying vec3 vNormal;
        varying vec3 vAmbient;
        varying vec3 vDiffuse;
        varying vec3 vSpecular;
        varying float vShininess;

        void main(void) {
            // Apply per-triangle-set transform first, then MVP
            vec4 transformedPosition = transformMatrix * vec4(vertexPosition, 1.0);
            gl_Position = mvpMatrix * transformedPosition;
            
            // Transform position to world space (with per-triangle-set transform)
            vPosition = vec3(modelMatrix * transformMatrix * vec4(vertexPosition, 1.0));
            
            // Transform normal to world space (with per-triangle-set transform)
            mat3 transformNormalMatrix = mat3(transformMatrix);
            vNormal = normalize(normalMatrix * transformNormalMatrix * vertexNormal);
            
            // Pass material properties to fragment shader
            vAmbient = vertexAmbient;
            vDiffuse = vertexDiffuse;
            vSpecular = vertexSpecular;
            vShininess = vertexShininess;
        }
    `;
    
    try {
        // console.log("fragment shader: "+fShaderCode);
        var fShader = gl.createShader(gl.FRAGMENT_SHADER); // create frag shader
        gl.shaderSource(fShader,fShaderCode); // attach code to shader
        gl.compileShader(fShader); // compile the code for gpu execution

        // console.log("vertex shader: "+vShaderCode);
        var vShader = gl.createShader(gl.VERTEX_SHADER); // create vertex shader
        gl.shaderSource(vShader,vShaderCode); // attach code to shader
        gl.compileShader(vShader); // compile the code for gpu execution
            
        if (!gl.getShaderParameter(fShader, gl.COMPILE_STATUS)) { // bad frag shader compile
            throw "error during fragment shader compile: " + gl.getShaderInfoLog(fShader);  
            gl.deleteShader(fShader);
        } else if (!gl.getShaderParameter(vShader, gl.COMPILE_STATUS)) { // bad vertex shader compile
            throw "error during vertex shader compile: " + gl.getShaderInfoLog(vShader);  
            gl.deleteShader(vShader);
        } else { // no compile errors
            var shaderProgram = gl.createProgram(); // create the single shader program
            program = shaderProgram; // store globally
            gl.attachShader(shaderProgram, fShader); // put frag shader in program
            gl.attachShader(shaderProgram, vShader); // put vertex shader in program
            gl.linkProgram(shaderProgram); // link program into gl context

            if (!gl.getProgramParameter(shaderProgram, gl.LINK_STATUS)) { // bad program link
                throw "error during shader program linking: " + gl.getProgramInfoLog(shaderProgram);
            } else { // no shader program link errors
                gl.useProgram(shaderProgram); // activate shader program (frag and vert)
                
                // Get attribute locations
                vertexPositionAttrib = gl.getAttribLocation(shaderProgram, "vertexPosition");
                gl.enableVertexAttribArray(vertexPositionAttrib);
                
                vertexNormalAttrib = gl.getAttribLocation(shaderProgram, "vertexNormal");
                gl.enableVertexAttribArray(vertexNormalAttrib);
                
                vertexAmbientAttrib = gl.getAttribLocation(shaderProgram, "vertexAmbient");
                gl.enableVertexAttribArray(vertexAmbientAttrib);
                
                vertexDiffuseAttrib = gl.getAttribLocation(shaderProgram, "vertexDiffuse");
                gl.enableVertexAttribArray(vertexDiffuseAttrib);
                
                vertexSpecularAttrib = gl.getAttribLocation(shaderProgram, "vertexSpecular");
                gl.enableVertexAttribArray(vertexSpecularAttrib);
                
                vertexShininessAttrib = gl.getAttribLocation(shaderProgram, "vertexShininess");
                gl.enableVertexAttribArray(vertexShininessAttrib);
                
                // Get uniform locations
                mvpMatrixUniform = gl.getUniformLocation(shaderProgram, "mvpMatrix");
                modelMatrixUniform = gl.getUniformLocation(shaderProgram, "modelMatrix");
                normalMatrixUniform = gl.getUniformLocation(shaderProgram, "normalMatrix");
                transformMatrixUniform = gl.getUniformLocation(shaderProgram, "transformMatrix");
                lightPositionUniform = gl.getUniformLocation(shaderProgram, "lightPosition");
                lightColorUniform = gl.getUniformLocation(shaderProgram, "lightColor");
                eyePositionUniform = gl.getUniformLocation(shaderProgram, "eyePosition");
            } // end if no shader program link errors
        } // end if no compile errors
    } // end try 
    
    catch(e) {
        console.log(e);
    } // end catch
} // end setup shaders

// render the loaded model
function renderTriangles() {
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); // clear frame/depth buffers
    
    updateView();
    
    if (matrixMode) {
        updateMatrixEffect();
    }
    
    setupMatrices();
    
    if (matrixMode) {
        renderMatrixEffect();
    } else {
        renderNormalTriangles();
    }
    
    requestAnimationFrame(renderTriangles);
}

function renderMatrixEffect() {
    var matrixData = createMatrixTriangles();
    
    gl.bindBuffer(gl.ARRAY_BUFFER, vertexBuffer);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(matrixData.vertices.flat()), gl.STATIC_DRAW);
    
    gl.bindBuffer(gl.ARRAY_BUFFER, normalBuffer);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(matrixData.normals.flat()), gl.STATIC_DRAW);
    
    gl.bindBuffer(gl.ARRAY_BUFFER, vertexBuffer);
    gl.vertexAttribPointer(vertexPositionAttrib, 3, gl.FLOAT, false, 0, 0);
    
    gl.bindBuffer(gl.ARRAY_BUFFER, normalBuffer);
    gl.vertexAttribPointer(vertexNormalAttrib, 3, gl.FLOAT, false, 0, 0);
    
    gl.uniformMatrix4fv(mvpMatrixUniform, false, mvpMatrix);
    gl.uniformMatrix4fv(modelMatrixUniform, false, modelMatrix);
    gl.uniformMatrix3fv(normalMatrixUniform, false, normalMatrix);
    gl.uniform3fv(lightPositionUniform, lightPosition);
    gl.uniform3fv(lightColorUniform, lightColor);
    gl.uniform3fv(eyePositionUniform, eye);
    gl.uniform1i(gl.getUniformLocation(program, "useUniformColors"), true);
    
    for (var i = 0; i < matrixDrops.length; i++) {
        gl.uniformMatrix4fv(transformMatrixUniform, false, matrixTransforms[i]);
        
        var color = matrixColors[i];
        gl.uniform3f(gl.getUniformLocation(program, "uAmbient"), color[0] * 0.3, color[1] * 0.3, color[2] * 0.3);
        gl.uniform3f(gl.getUniformLocation(program, "uDiffuse"), color[0], color[1], color[2]);
        gl.uniform3f(gl.getUniformLocation(program, "uSpecular"), color[0] * 0.8, color[1] * 0.8, color[2] * 0.8);
        gl.uniform1f(gl.getUniformLocation(program, "uShininess"), 5.0);
        
        gl.drawArrays(gl.TRIANGLES, i * 3, 3);
    }
}

function renderNormalTriangles() {
    gl.bindBuffer(gl.ARRAY_BUFFER, vertexBuffer);
    gl.vertexAttribPointer(vertexPositionAttrib, 3, gl.FLOAT, false, 0, 0);
    
    gl.bindBuffer(gl.ARRAY_BUFFER, normalBuffer);
    gl.vertexAttribPointer(vertexNormalAttrib, 3, gl.FLOAT, false, 0, 0);
    
    gl.bindBuffer(gl.ARRAY_BUFFER, ambientBuffer);
    gl.vertexAttribPointer(vertexAmbientAttrib, 3, gl.FLOAT, false, 0, 0);
    
    gl.bindBuffer(gl.ARRAY_BUFFER, diffuseBuffer);
    gl.vertexAttribPointer(vertexDiffuseAttrib, 3, gl.FLOAT, false, 0, 0);
    
    gl.bindBuffer(gl.ARRAY_BUFFER, specularBuffer);
    gl.vertexAttribPointer(vertexSpecularAttrib, 3, gl.FLOAT, false, 0, 0);
    
    gl.bindBuffer(gl.ARRAY_BUFFER, shininessBuffer);
    gl.vertexAttribPointer(vertexShininessAttrib, 1, gl.FLOAT, false, 0, 0);
    
    gl.uniformMatrix4fv(mvpMatrixUniform, false, mvpMatrix);
    gl.uniformMatrix4fv(modelMatrixUniform, false, modelMatrix);
    gl.uniformMatrix3fv(normalMatrixUniform, false, normalMatrix);
    gl.uniform3fv(lightPositionUniform, lightPosition);
    gl.uniform3fv(lightColorUniform, lightColor);
    gl.uniform3fv(eyePositionUniform, eye);
    gl.uniform1i(gl.getUniformLocation(program, "useUniformColors"), false);
    
    var currentVertexIndex = 0;
    for (var whichSet = 0; whichSet < triangleData.length; whichSet++) {
        var triangleSet = triangleData[whichSet];
        
        gl.uniformMatrix4fv(transformMatrixUniform, false, triangleSetTransforms[whichSet]);
        
        gl.drawArrays(gl.TRIANGLES, currentVertexIndex, triangleSet.vertices.length);
        
        currentVertexIndex += triangleSet.vertices.length;
    }
} // end render triangles


/* MAIN -- HERE is where execution begins after window load */

function main() {
  
  setupWebGL(); // set up the webGL environment
  setupMatrices(); // set up view and projection matrices
  loadTriangles(); // load in the triangles from tri file
  setupShaders(); // setup the webGL shaders
  
  // Add keyboard event listeners
  document.addEventListener('keydown', handleKeyDown);
  document.addEventListener('keyup', handleKeyUp);
  
  renderTriangles(); // draw the triangles using webGL
  
} // end main
