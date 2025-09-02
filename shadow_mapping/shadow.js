var gl;
var canvas;
var matrixStack = [];

var renderPassShaderProgram;
var shadowPassShaderProgram;

var FBO;
var depthTextureSize = 1024;
var depthTexture;
var render_pass = 0;

var zAngle = 0.0;
var yAngle = 0.0;
var prevMouseX = 0.0;
var prevMouseY = 0.0;
var cameraAngle = 0.0;

var aPositionLocation;
var aNormalLocation; 
var aTexCoordLocation;
var uVMatrixLocation;
var uMMatrixLocation;
var uPMatrixLocation;
var uLVMatrixLocation;
var uLightPositionLocation 
var uAmbientColorLocation; 
var uDiffuseColorLocation; 
var uSpecularColorLocation; 

var uEyePosLocation;//

var vMatrix = mat4.create(); // view matrix
var mMatrix = mat4.create(); // model matrix
var pMatrix = mat4.create(); //projection matrix
var lvMatrix = mat4.create(); //light view matrix
var uNormalMatrix = mat3.create(); // normal matrix

var cubeBuf;
var cubeIndexBuf;
var cubeNormalBuf;
var cubeTexBuf;
var spBuf;
var spIndexBuf;
var spNormalBuf;
var spTexBuf;

var spVerts = [];
var spIndicies = [];
var spNormals = [];
var spTexCoords = [];

var degree = 0.0; 

var objVertexPositionBuffer; //
var objVertexNormalBuffer; //
var objVertexIndexBuffer; //
var objVertexTextureBuffer; //

var uTextureLocation; //

var teapot_json = "teapot.json";

var lightPosition = [-0.5, 3.0, -0.5]; 
var aColor = [0.0, 0.0, 0.0]; 
var dColor = [0.0, 0.0, 0.0]; 
var sColor = [1.0, 1.0, 1.0];

var startEyePos = [0.0, 1.5, 3.0];
var eyePos = [0.0, 1.5, 3.0]; // camera/eye position
var COI = [0.0, 0.0, 0.0]; //
var viewUp = [0.0, 1.0, 0.0]; //
var animation;
var toggleOn = 0; 


var xCam = 0;
var yCam = 0;
var zCam = 0;


const vertexShadowPassShaderCode = `#version 300 es
in vec3 aPosition; 
in vec2 aNormal; 
in vec2 aTexCoords; 

uniform mat4 uMMatrix; 
uniform mat4 uPMatrix; 
uniform mat4 uVMatrix; 

out vec2 uNormal;
out vec2 uTexture;

void main(){
uNormal = aNormal;
uTexture = aTexCoords;
gl_Position = uPMatrix*uVMatrix*uMMatrix*vec4(aPosition, 1.0); 
}`;

// Fragment Shader for shadow pass
const fragShadowPassShaderCode = `#version 300 es
precision highp float; 

in vec2 uNormal;
in vec2 uTexture;

out vec4 fragColor; 

void main(){
    fragColor = vec4(0.0, 0.0, 0.0, 1.0); 
}`;

const renderVertexShaderCode = `#version 300 es
in vec3 aPosition;
in vec3 aNormal;
in vec2 aTexCoords;

uniform mat4 uMMatrix;
uniform mat4 uPMatrix;
uniform mat4 uVMatrix;
uniform mat4 uLVMatrix;
uniform vec3 uLightPosition;

out vec3 N;
out vec3 L;
out vec3 V;
out vec4 shadowTextureCoord;
out vec2 fragTexCoord;

void main() {

  vec3 PosEyeSpace = (uVMatrix * uMMatrix * vec4(aPosition, 1.0)).xyz;
  
  //calculating vectors for light
  mat3 uNMatrix = transpose(inverse(mat3(uVMatrix * uMMatrix)));
  N = normalize(uNMatrix * aNormal);
  vec4 LightViewSpace = uVMatrix * vec4(uLightPosition, 1);
  L = normalize(vec3(LightViewSpace) - PosEyeSpace);
  V = normalize(-PosEyeSpace);

  const mat4 textureTransformMat = 
  mat4(0.5, 0.0, 0.0, 0.0, 
  0.0, 0.5, 0.0, 0.0, 
  0.0, 0.0, 0.5, 0.0, 
  0.5, 0.5, 0.5, 1.0);

  // pass texture coordinate to frag shader
  fragTexCoord = aTexCoords;

  // calculate clip space position
  gl_Position =  uPMatrix * uVMatrix * uMMatrix * vec4(aPosition,1.0);

  mat4 lightprojectionMat = textureTransformMat * uPMatrix*uLVMatrix*uMMatrix; 
  shadowTextureCoord = lightprojectionMat * vec4(aPosition, 1.0); 
}`;

const renderFragShaderCode = `#version 300 es
precision highp float;

in vec2 fragTexCoord;
in vec4 shadowTextureCoord;
in vec3 N; 
in vec3 L; 
in vec3 V; 

uniform sampler2D imageTexture;
uniform vec3 uAColor; 
uniform vec3 uDColor; 
uniform vec3 uSColor; 

out vec4 fragColor;

void main() {
  vec3 R = normalize(reflect(-L, N));

  //Shadow Mapping
  vec3 projectedTexcoord = shadowTextureCoord.xyz/shadowTextureCoord.w;
  float currentDepth = projectedTexcoord.z; 
  float closestDepth = texture(imageTexture, projectedTexcoord.xy).r; 
  float shadowFactor = (currentDepth-0.00005) > closestDepth ? 0.3 : 1.0;

  // Compute Phong shading
  float amb_term = 0.16;
  float diffuse_term = shadowFactor*max(dot(L, N), 0.0);
  float specular_term = shadowFactor*pow(max(dot(R, V), 0.0), 12.0);
  vec3 phong = amb_term * uAColor + diffuse_term * uDColor + specular_term * uSColor;
  vec4 phongColor = vec4(phong, 1.0);

  fragColor = phongColor;
}`;

function pushMatrix(stack, m) {
    //necessary because javascript only does shallow push
    var copy = mat4.create(m);
    stack.push(copy);
}
  
function popMatrix(stack) {
    if (stack.length > 0) return stack.pop();
    else console.log("stack has no matrix to pop!");
}
  
function degToRad(degrees) {
    return (degrees * Math.PI) / 180;
}

//NOT TO BE CHANGED 
function initGL(canvas) {
    try {
      gl = canvas.getContext("webgl2"); // the graphics webgl2 context
      gl.viewportWidth = canvas.width; // the width of the canvas
      gl.viewportHeight = canvas.height; // the height
    } catch (e) {}
    if (!gl) {
      alert("WebGL initialization failed");
    }
}

function vertexShaderSetup(vertexShaderCode) {
    shader = gl.createShader(gl.VERTEX_SHADER);
    gl.shaderSource(shader, vertexShaderCode);
    gl.compileShader(shader);
    // Error check whether the shader is compiled correctly
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
      alert(gl.getShaderInfoLog(shader));
      return null;
    }
    return shader;
}
  
function fragmentShaderSetup(fragShaderCode) {
    shader = gl.createShader(gl.FRAGMENT_SHADER);
    gl.shaderSource(shader, fragShaderCode);
    gl.compileShader(shader);
    // Error check whether the shader is compiled correctly
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
      alert(gl.getShaderInfoLog(shader));
      return null;
    }
    return shader;
}

function initShaders(vertexShaderCode, fragShaderCode){
    shaderProgram = gl.createProgram();

    var vertexShader = vertexShaderSetup(vertexShaderCode);
    var fragmentShader = fragmentShaderSetup(fragShaderCode);

    // attach the shaders
    gl.attachShader(shaderProgram, vertexShader);
    gl.attachShader(shaderProgram, fragmentShader);
    //link the shader program
    gl.linkProgram(shaderProgram);

    // check for compiiion and linking status
    if (!gl.getProgramParameter(shaderProgram, gl.LINK_STATUS)) {
        console.log(gl.getShaderInfoLog(vertexShader));
        console.log(gl.getShaderInfoLog(fragmentShader));
    }

    //finally use the program.
    gl.useProgram(shaderProgram);

    return shaderProgram;
}
//NOT TO BE CHANGED END

function initDepthFBO() {
    depthTexture = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, depthTexture);
    gl.texImage2D(
      gl.TEXTURE_2D,
      0,
      gl.DEPTH_COMPONENT24,
      depthTextureSize,
      depthTextureSize,
      0,
      gl.DEPTH_COMPONENT,
      gl.UNSIGNED_INT,
      null
    );
  
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  
    FBO = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, FBO);
    FBO.width = depthTextureSize;
    FBO.height = depthTextureSize;
  
    gl.framebufferTexture2D(
      gl.FRAMEBUFFER,
      gl.DEPTH_ATTACHMENT,
      gl.TEXTURE_2D,
      depthTexture,
      0
    );
  
    var FBOstatus = gl.checkFramebufferStatus(gl.FRAMEBUFFER);
    if (FBOstatus != gl.FRAMEBUFFER_COMPLETE)
      console.error("GL_FRAMEBUFFER_COMPLETE failed, CANNOT use FBO");
}

function initSphere(nslices, nstacks, radius) {
    for (var i = 0; i <= nslices; i++) {
      var angle = (i * Math.PI) / nslices;
      var comp1 = Math.sin(angle);
      var comp2 = Math.cos(angle);
  
      for (var j = 0; j <= nstacks; j++) {
        var phi = (j * 2 * Math.PI) / nstacks;
        var comp3 = Math.sin(phi);
        var comp4 = Math.cos(phi);
  
        var xcood = comp4 * comp1;
        var ycoord = comp2;
        var zcoord = comp3 * comp1;
        var utex = 1 - j / nstacks; //TEXTURE COORDS
        var vtex = 1 - i / nslices; //TEXTURE COORDS
  
        spVerts.push(radius * xcood, radius * ycoord, radius * zcoord);
        spNormals.push(xcood, ycoord, zcoord);
        spTexCoords.push(utex, vtex);
      }
    }
  
    // now compute the indices here
    for (var i = 0; i < nslices; i++) {
      for (var j = 0; j < nstacks; j++) {
        var id1 = i * (nstacks + 1) + j;
        var id2 = id1 + nstacks + 1;
  
        spIndicies.push(id1, id2, id1 + 1);
        spIndicies.push(id2, id2 + 1, id1 + 1);
      }
    }
}
  
function initSphereBuffer() {
    var nslices = 50;
    var nstacks = 50;
    var radius = 1.0;
  
    initSphere(nslices, nstacks, radius);
  
    // buffer for vertices
    spBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, spBuf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(spVerts), gl.STATIC_DRAW);
    spBuf.itemSize = 3;
    spBuf.numItems = spVerts.length / 3;
  
    // buffer for indices
    spIndexBuf = gl.createBuffer();
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, spIndexBuf);
    gl.bufferData(
      gl.ELEMENT_ARRAY_BUFFER,
      new Uint32Array(spIndicies),
      gl.STATIC_DRAW
    );
    spIndexBuf.itemsize = 1;
    spIndexBuf.numItems = spIndicies.length;
  
    // buffer for normals
    spNormalBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, spNormalBuf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(spNormals), gl.STATIC_DRAW);
    spNormalBuf.itemSize = 3;
    spNormalBuf.numItems = spNormals.length / 3;
  
    // buffer for texture coordinates
    spTexBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, spTexBuf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(spTexCoords), gl.STATIC_DRAW);
    spTexBuf.itemSize = 2;
    spTexBuf.numItems = spTexCoords.length / 2;
}
  
function drawSphere() {
    gl.bindBuffer(gl.ARRAY_BUFFER, spBuf);
    gl.vertexAttribPointer(
      aPositionLocation,
      spBuf.itemSize,
      gl.FLOAT,
      false,
      0,
      0
    );

    gl.bindBuffer(gl.ARRAY_BUFFER, spNormalBuf);
    gl.vertexAttribPointer(
        aNormalLocation,
        spNormalBuf.itemSize,
        gl.FLOAT,
        false,
        0,
        0
    );
  
    gl.bindBuffer(gl.ARRAY_BUFFER, spTexBuf);
    gl.vertexAttribPointer(
      aTexCoordLocation,
      spTexBuf.itemSize,
      gl.FLOAT,
      false,
      0,
      0
    );
  
    // Draw elementary arrays - triangle indices
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, spIndexBuf);
  
    gl.uniformMatrix4fv(uMMatrixLocation, false, mMatrix);
    gl.uniformMatrix4fv(uVMatrixLocation, false, vMatrix);
    gl.uniformMatrix4fv(uPMatrixLocation, false, pMatrix);

    if(render_pass === 1){
      gl.uniformMatrix4fv(uLVMatrixLocation, false, lvMatrix);
      gl.uniform3fv(uLightPositionLocation, lightPosition);
      gl.uniform3fv(uAmbientColorLocation, aColor);
      gl.uniform3fv(uDiffuseColorLocation, dColor);
      gl.uniform3fv(uSpecularColorLocation, sColor);
    }
  
    gl.drawElements(gl.TRIANGLES, spIndexBuf.numItems, gl.UNSIGNED_INT, 0);
}

//SAME FOR CUBE
function initCubeBuffer() {
    var vertices = [
        // Front face
        -0.5, -0.5, 0.5, 0.5, -0.5, 0.5, 0.5, 0.5, 0.5, -0.5, 0.5, 0.5,
        // Back face
        -0.5, -0.5, -0.5, 0.5, -0.5, -0.5, 0.5, 0.5, -0.5, -0.5, 0.5, -0.5,
        // Top face
        -0.5, 0.5, -0.5, 0.5, 0.5, -0.5, 0.5, 0.5, 0.5, -0.5, 0.5, 0.5,
        // Bottom face
        -0.5, -0.5, -0.5, 0.5, -0.5, -0.5, 0.5, -0.5, 0.5, -0.5, -0.5, 0.5,
        // Right face
        0.5, -0.5, -0.5, 0.5, 0.5, -0.5, 0.5, 0.5, 0.5, 0.5, -0.5, 0.5,
        // Left face
        -0.5, -0.5, -0.5, -0.5, 0.5, -0.5, -0.5, 0.5, 0.5, -0.5, -0.5, 0.5,
    ];
    cubeBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, cubeBuf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(vertices), gl.STATIC_DRAW);
    cubeBuf.itemSize = 3;
    cubeBuf.numItems = vertices.length / 3;
  
    var normals = [
        // Front face
        0.0, 0.0, 1.0, 0.0, 0.0, 1.0, 0.0, 0.0, 1.0, 0.0, 0.0, 1.0,
        // Back face
        0.0, 0.0, -1.0, 0.0, 0.0, -1.0, 0.0, 0.0, -1.0, 0.0, 0.0, -1.0,
        // Top face
        0.0, 1.0, 0.0, 0.0, 1.0, 0.0, 0.0, 1.0, 0.0, 0.0, 1.0, 0.0,
        // Bottom face
        0.0, -1.0, 0.0, 0.0, -1.0, 0.0, 0.0, -1.0, 0.0, 0.0, -1.0, 0.0,
        // Right face
        1.0, 0.0, 0.0, 1.0, 0.0, 0.0, 1.0, 0.0, 0.0, 1.0, 0.0, 0.0,
        // Left face
        -1.0, 0.0, 0.0, -1.0, 0.0, 0.0, -1.0, 0.0, 0.0, -1.0, 0.0, 0.0,
    ];
    cubeNormalBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, cubeNormalBuf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(normals), gl.STATIC_DRAW);
    cubeNormalBuf.itemSize = 3;
    cubeNormalBuf.numItems = normals.length / 3;
    
    var texcoords = [
        0, 0, 1, 0, 1, 1, 0, 1,
        0, 0, 1, 0, 1, 1, 0, 1,
        0, 0, 1, 0, 1, 1, 0, 1,
        0, 0, 1, 0, 1, 1, 0, 1,
        0, 0, 1, 0, 1, 1, 0, 1,
        0, 0, 1, 0, 1, 1, 0, 1,
    ];
    cubeTexBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, cubeTexBuf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(texcoords), gl.STATIC_DRAW);
    cubeTexBuf.itemSize = 2;
    cubeTexBuf.numItems = texcoords.length / 2;

    var indices = [
      0,
      1,
      2,
      0,
      2,
      3, // Front face
      4,
      5,
      6,
      4,
      6,
      7, // Back face
      8,
      9,
      10,
      8,
      10,
      11, // Top face
      12,
      13,
      14,
      12,
      14,
      15, // Bottom face
      16,
      17,
      18,
      16,
      18,
      19, // Right face
      20,
      21,
      22,
      20,
      22,
      23, // Left face
    ];
    cubeIndexBuf = gl.createBuffer();
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, cubeIndexBuf);
    gl.bufferData(
        gl.ELEMENT_ARRAY_BUFFER,
        new Uint16Array(indices),
        gl.STATIC_DRAW
    );
    cubeIndexBuf.itemSize = 1;
    cubeIndexBuf.numItems = indices.length;
}

function drawCube() {
    gl.bindBuffer(gl.ARRAY_BUFFER, cubeBuf);
    gl.vertexAttribPointer(
        aPositionLocation,
        cubeBuf.itemSize,
        gl.FLOAT,
        false,
        0,
        0
    );
        
    gl.bindBuffer(gl.ARRAY_BUFFER, cubeNormalBuf);
    gl.vertexAttribPointer(
        aNormalLocation,
        cubeNormalBuf.itemSize,
        gl.FLOAT,
        false,
        0,
        0
    );
  
    gl.bindBuffer(gl.ARRAY_BUFFER, cubeTexBuf);
    gl.vertexAttribPointer(
        aTexCoordLocation,
        cubeTexBuf.itemSize,
        gl.FLOAT,
        false,
        0,
        0
    );

    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, cubeIndexBuf);
  
    gl.uniformMatrix4fv(uMMatrixLocation, false, mMatrix);
    gl.uniformMatrix4fv(uVMatrixLocation, false, vMatrix);
    gl.uniformMatrix4fv(uPMatrixLocation, false, pMatrix);
  
    if(render_pass === 1){
      gl.uniformMatrix4fv(uLVMatrixLocation, false, lvMatrix);
      gl.uniform3fv(uLightPositionLocation, lightPosition);
      gl.uniform3fv(uAmbientColorLocation, aColor);
      gl.uniform3fv(uDiffuseColorLocation, dColor);
      gl.uniform3fv(uSpecularColorLocation, sColor);
    }
  
    gl.drawElements(gl.TRIANGLES, cubeIndexBuf.numItems, gl.UNSIGNED_SHORT, 0);
}

function initObject() {
    var request = new XMLHttpRequest();
    request.open("GET", teapot_json);
    request.overrideMimeType("application/json");
    request.onreadystatechange = function () {
      if (request.readyState == 4) {
        processObject(JSON.parse(request.responseText));
      }
    };
    request.send();
}

function processObject(objData) {
    objVertexPositionBuffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, objVertexPositionBuffer);
    gl.bufferData(
      gl.ARRAY_BUFFER,
      new Float32Array(objData.vertexPositions),
      gl.STATIC_DRAW
    );
    objVertexPositionBuffer.itemSize = 3;
    objVertexPositionBuffer.numItems = objData.vertexPositions.length / 3;
  
    objVertexNormalBuffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, objVertexNormalBuffer);
    gl.bufferData(
        gl.ARRAY_BUFFER,
        new Float32Array(objData.vertexNormals),
        gl.STATIC_DRAW
    );
    objVertexNormalBuffer.itemSize = 3;
    objVertexNormalBuffer.numItems = objData.vertexNormals.length / 3;

    objVertexTextureBuffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, objVertexTextureBuffer);
    gl.bufferData(
        gl.ARRAY_BUFFER,
        new Float32Array(objData.vertexTextureCoords),
        gl.STATIC_DRAW
    );
    objVertexTextureBuffer.itemSize = 2;
    objVertexTextureBuffer.numItems = objData.vertexTextureCoords.length / 2;


    objVertexIndexBuffer = gl.createBuffer();
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, objVertexIndexBuffer);
    gl.bufferData(
      gl.ELEMENT_ARRAY_BUFFER,
      new Uint32Array(objData.indices),
      gl.STATIC_DRAW
    );
    objVertexIndexBuffer.itemSize = 1;
    objVertexIndexBuffer.numItems = objData.indices.length;
  
    drawScene();
}

function drawKettle() {
    dColor = [0.357, 0.788, 0.553];
    pushMatrix(matrixStack, mMatrix);
    mMatrix = mat4.translate(mMatrix, [-0.7, 0, 0.5]);
    mMatrix = mat4.scale(mMatrix, [0.06, 0.06, 0.06]);

    gl.bindBuffer(gl.ARRAY_BUFFER, objVertexPositionBuffer);
    gl.vertexAttribPointer(
      aPositionLocation,
      objVertexPositionBuffer.itemSize,
      gl.FLOAT,
      false,
      0,
      0
    );

    gl.bindBuffer(gl.ARRAY_BUFFER, objVertexNormalBuffer);
    gl.vertexAttribPointer(
      aNormalLocation,
      objVertexNormalBuffer.itemSize,
      gl.FLOAT,
      false,
      0,
      0
    );
  
    gl.bindBuffer(gl.ARRAY_BUFFER, objVertexTextureBuffer);
    gl.vertexAttribPointer(
      aTexCoordLocation,
      objVertexTextureBuffer.itemSize,
      gl.FLOAT,
      false,
      0,
      0
    );
  
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, objVertexIndexBuffer);
  
    gl.uniformMatrix4fv(uMMatrixLocation, false, mMatrix);
    gl.uniformMatrix4fv(uVMatrixLocation, false, vMatrix);
    gl.uniformMatrix4fv(uPMatrixLocation, false, pMatrix);

    if(render_pass === 1){
      gl.uniformMatrix4fv(uLVMatrixLocation, false, lvMatrix);
      gl.uniform3fv(uLightPositionLocation, lightPosition);
      gl.uniform3fv(uAmbientColorLocation, aColor);
      gl.uniform3fv(uDiffuseColorLocation, dColor);
      gl.uniform3fv(uSpecularColorLocation, sColor);
    }
  
    gl.drawElements(
      gl.TRIANGLES,
      objVertexIndexBuffer.numItems,
      gl.UNSIGNED_INT,
      0
    );

    mMatrix = popMatrix(matrixStack);
}

function drawTable(){
    dColor = [0.741, 0.741, 0.741];
    pushMatrix(matrixStack, mMatrix);
    mMatrix = mat4.translate(mMatrix, [0, -0.5, 0]);
    mMatrix = mat4.scale(mMatrix, [3.1, 0.01, 3.1]);
    drawCube();

    mMatrix = popMatrix(matrixStack);
}

function drawBall(){
    dColor = [0.141, 0.478, 0.788];
    pushMatrix(matrixStack, mMatrix);
    mMatrix = mat4.translate(mMatrix, [0.9, -0.1, 0]);
    mMatrix = mat4.scale(mMatrix, [0.4, 0.4, 0.4]);
    drawSphere();

    mMatrix = popMatrix(matrixStack);
}


function drawSceneShadow(lightPosition) {
  render_pass = 0;
  gl.bindFramebuffer(gl.FRAMEBUFFER, FBO); // Bind FBO for depth map rendering
  gl.viewport(0, 0, depthTextureSize, depthTextureSize);
  
  shaderProgram = shadowPassShaderProgram; // Use shadow pass shader program
  gl.useProgram(shaderProgram);

  //get locations of attributes declared in the vertex shader
  aPositionLocation = gl.getAttribLocation(shaderProgram, "aPosition");
  aNormalLocation = gl.getAttribLocation(shaderProgram, "aNormal"); 
  aTexCoordLocation = gl.getAttribLocation(shaderProgram, "aTexCoords");

  uMMatrixLocation = gl.getUniformLocation(shaderProgram, "uMMatrix");
  uPMatrixLocation = gl.getUniformLocation(shaderProgram, "uPMatrix");
  uVMatrixLocation = gl.getUniformLocation(shaderProgram, "uVMatrix");

  //enable the attribute arrays
  gl.enableVertexAttribArray(aPositionLocation);
  gl.enableVertexAttribArray(aNormalLocation);
  gl.enableVertexAttribArray(aTexCoordLocation);

  gl.clearColor(0, 0, 0, 1.0);
  gl.clear(gl.DEPTH_BUFFER_BIT);
  gl.enable(gl.DEPTH_TEST); 

  //set up the model matrix
  mat4.identity(mMatrix);

  // set up the view matrix, multiply into the modelview matrix
  mat4.identity(vMatrix);
  vMatrix = mat4.lookAt(lightPosition, [xCam, yCam, zCam], [0, 1, 0], vMatrix);

  //set up projection matrix
  mat4.identity(pMatrix);
  mat4.perspective(60, 1.0, 0.01, 1000, pMatrix);

  drawTable();
  drawKettle();
  drawBall();
}

function drawSceneMain(eyePos){
  render_pass = 1;
  gl.bindFramebuffer(gl.FRAMEBUFFER, null); // Unbind FBO for main rendering
  gl.viewport(0, 0, gl.viewportWidth, gl.viewportHeight); // Set viewport to canvas size
 
  shaderProgram = renderPassShaderProgram; // Use render shader program
  gl.useProgram(shaderProgram);

  //get locations of attributes declared in the vertex shader
  aPositionLocation = gl.getAttribLocation(shaderProgram, "aPosition");
  aNormalLocation = gl.getAttribLocation(shaderProgram, "aNormal"); 
  aTexCoordLocation = gl.getAttribLocation(shaderProgram, "aTexCoords");

  uMMatrixLocation = gl.getUniformLocation(shaderProgram, "uMMatrix");
  uPMatrixLocation = gl.getUniformLocation(shaderProgram, "uPMatrix");
  uVMatrixLocation = gl.getUniformLocation(shaderProgram, "uVMatrix");
  uLVMatrixLocation = gl.getUniformLocation(shaderProgram, "uLVMatrix");
  uLightPositionLocation = gl.getUniformLocation(shaderProgram, 'uLightPosition');

  uAmbientColorLocation = gl.getUniformLocation(shaderProgram, 'uAColor');
  uDiffuseColorLocation = gl.getUniformLocation(shaderProgram, 'uDColor');
  uSpecularColorLocation = gl.getUniformLocation(shaderProgram, 'uSColor');

  //texture location in shader
  uTextureLocation = gl.getUniformLocation(shaderProgram, "imageTexture");

  //enable the attribute arrays
  gl.enableVertexAttribArray(aPositionLocation);
  gl.enableVertexAttribArray(aNormalLocation);
  gl.enableVertexAttribArray(aTexCoordLocation);

  
  gl.clearColor(0, 0, 0, 1.0);
  gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
  gl.enable(gl.DEPTH_TEST);

  //set up the model matrix
  mat4.identity(mMatrix);

  // set up the view matrix, multiply into the modelview matrix
  mat4.identity(vMatrix);
  vMatrix = mat4.lookAt(eyePos, [xCam, yCam, zCam], [0, 1, 0], vMatrix);

  //set up projection matrix
  mat4.identity(pMatrix);
  mat4.perspective(60, 1.0, 0.01, 1000, pMatrix);

  mat4.identity(lvMatrix);
  lvMatrix = mat4.lookAt(lightPosition, [xCam, yCam, zCam], [0, 1, 0], lvMatrix);
  
  gl.activeTexture(gl.TEXTURE0);
  gl.bindTexture(gl.TEXTURE_2D, depthTexture);
  gl.uniform1i(uTextureLocation, 0);

  drawTable();
  drawKettle();
  drawBall();
}

function drawScene(){
  if(animation){
    window.cancelAnimationFrame(animation);
  }
  animate = function () {
    const cosTheta = Math.cos(degToRad(degree));
    const sinTheta = Math.sin(degToRad(degree));

    eyePos[0] = startEyePos[0] * cosTheta - startEyePos[2] * sinTheta;
    eyePos[2] = startEyePos[0] * sinTheta + startEyePos[2] * cosTheta;
    
    if (toggleOn) {
      degree += 0.3;
    }

    
    
    drawSceneShadow(lightPosition);

    
    drawSceneMain(eyePos);

    animation = window.requestAnimationFrame(animate);
  };
  animate();
}

function webGLStart() {
    canvas = document.getElementById("view");

    const light_slider = document.getElementById("lightPositionSlider"); // Get light position slider
    
    // Update light source position when slider value changes
    light_slider.addEventListener("input", ({ target: { value } }) => {
      lightPosition = [-0.5, 3.0, -0.5]; 
      lightPosition[0] = lightPosition[0] + parseFloat(value);
      drawScene();
    });
    
    const button = document.getElementById("animateToggle"); // Get animation checkbox
    
    // Toggle animation on checkbox change
    button.addEventListener("change", function () {
        toggleOn = !toggleOn;
        drawScene();
    });
  
    initGL(canvas);
    shadowPassShaderProgram = initShaders(
      vertexShadowPassShaderCode,
      fragShadowPassShaderCode
    );
    
    renderPassShaderProgram = initShaders(
        renderVertexShaderCode,
        renderFragShaderCode
    );

    //initialize buffers for the shapes
    initSphereBuffer();
    initCubeBuffer();
    initObject();

    initDepthFBO();

}