var gl;
var canvas;
var matrixStack = [];

var cubeBuf;
var cubeIndexBuf;
var cubeNormalBuf;
var spBuf;
var spIndexBuf;
var spNormalBuf;

var spVerts = [];
var spIndicies = [];
var spNormals = [];

var aPositionLocation;
var aNormalLocation;
var uPMatrixLocation;
var uMMatrixLocation;
var uVMatrixLocation;
var normalMatrixLocation;
var uLightPositionLocation
var uAmbientColorLocation;
var uDiffuseColorLocation;
var uSpecularColorLocation;

var degree1 = 0.0;
var degree0 = 0.0;
var degree2 = 0.0;
var degree3 = 0.0;
var degree4 = 0.0;
var degree5 = 0.0;
var prevMouseX = 0.0;
var prevMouseY = 0.0;

// initialize model, view, and projection matrices
var vMatrix = mat4.create(); // view matrix
var mMatrix = mat4.create(); // model matrix
var pMatrix = mat4.create(); //projection matrix
var uNormalMatrix = mat3.create(); // normal matrix

////////////////////////////////////////
var lightPosition = [3.0, 4.0, 4.0];
var aColor = [1.0, 1.0, 1.0];
var dColor = [1.0, 1.0, 1.0];
var sColor = [1.0, 1.0, 1.0];

// specify camera/eye coordinate system parameters
var eyePos = [0.0, 0.0, 2.0];
var COI = [0.0, 0.0, 0.0];
var viewUp = [0.0, 1.0, 0.0];

const flatVertexShaderCode = `#version 300 es
in vec3 aPosition;
in vec3 aNormal;
uniform mat4 uMMatrix;
uniform mat4 uPMatrix;
uniform mat4 uVMatrix;

out vec3 PosEyeSpace;
out vec3 Normal;
out mat4 viewMatrix;

void main(){
  gl_Position = uPMatrix * uVMatrix * uMMatrix * vec4(aPosition, 1.0);
  PosEyeSpace = (uVMatrix * uMMatrix * vec4(aPosition, 1.0)).xyz;
  viewMatrix = uVMatrix;
  Normal = aNormal;
}`;

const flatFragShaderCode = `#version 300 es
precision mediump float;
in vec3 PosEyeSpace;
in mat4 viewMatrix;
in vec3 Normal;

uniform vec3 uLightPosition;
uniform vec3 uAColor;
uniform vec3 uDColor;
uniform vec3 uSColor;

out vec4 fragColor;

void main(){
  vec3 N = normalize(cross(dFdx(PosEyeSpace), dFdy(PosEyeSpace)));

  vec4 LightViewSpace = viewMatrix * vec4(uLightPosition, 1);
  vec3 L = normalize(vec3(LightViewSpace) - PosEyeSpace);
  vec3 R = normalize(-reflect(L, N));
  vec3 V = normalize(-PosEyeSpace);

  float amb_term = 0.15;
  float diffuse_term = max(dot(L, N), 0.0);
  float specular_term = pow(max(dot(R, V), 0.0), 25.0);

  vec3 color = amb_term * uAColor + diffuse_term * uDColor + specular_term * uSColor;
  
  fragColor = vec4(color, 1.0);
}`;

const perVertVertexShaderCode = `#version 300 es
in vec3 aPosition;
in vec3 aNormal;

uniform mat4 uMMatrix;
uniform mat4 uPMatrix;
uniform mat4 uVMatrix;

uniform vec3 uLightPosition;
uniform vec3 uAColor;
uniform vec3 uDColor;
uniform vec3 uSColor;

out vec4 fragColor;

void main() {
  vec3 PosEyeSpace = (uVMatrix * uMMatrix * vec4(aPosition, 1.0)).xyz;
  gl_Position = uPMatrix * uVMatrix * uMMatrix * vec4(aPosition, 1.0);

  mat3 uNMatrix = transpose(inverse(mat3(uVMatrix * uMMatrix)));

  vec3 N = normalize(uNMatrix * aNormal);
  vec4 LightViewSpace = uVMatrix * vec4(uLightPosition, 1);
  vec3 L = normalize(vec3(LightViewSpace) - PosEyeSpace);
  vec3 V = normalize(-PosEyeSpace);
  vec3 R = reflect(-L, N);

  // Compute Phong shading
  float amb_term = 0.15;
  float diffuse_term = max(dot(L, N), 0.0);
  float specular_term = pow(max(dot(R, V), 0.0), 25.0);

  vec3 color = amb_term * uAColor + diffuse_term * uDColor + specular_term * uSColor;
  
  fragColor = vec4(color, 1.0);
}`;

const perVertFragShaderCode = `#version 300 es
precision mediump float;
in vec4 fragColor;
out vec4 fragcolor;

void main() {
    fragcolor = fragColor;
}`;

const perFragVertexShaderCode = `#version 300 es
in vec3 aPosition;
in vec3 aNormal;
uniform mat4 uMMatrix;
uniform mat4 uPMatrix;
uniform mat4 uVMatrix;
uniform vec3 uLightPosition;

out vec3 PosEyeSpace;
out vec3 N;
out vec3 L;
out vec3 V;

void main() {

    PosEyeSpace = (uVMatrix * uMMatrix * vec4(aPosition, 1.0)).xyz;
    gl_Position = uPMatrix * uVMatrix * uMMatrix * vec4(aPosition, 1.0);

    mat3 uNMatrix = transpose(inverse(mat3(uVMatrix * uMMatrix)));
    N = normalize(uNMatrix * aNormal);
    vec4 LightViewSpace = uVMatrix * vec4(uLightPosition, 1);
    L = normalize(vec3(LightViewSpace) - PosEyeSpace);
    V = normalize(-PosEyeSpace);
}`;

const perFragFragShaderCode = `#version 300 es
precision mediump float; 

in vec3 N; 
in vec3 L; 
in vec3 V; 

uniform vec3 uAColor; 
uniform vec3 uDColor; 
uniform vec3 uSColor; 

out vec4 fragColor;

void main(){

  vec3 R = normalize(reflect(-L, N));

  // Compute Phong shading
  float amb_term = 0.15;
  float diffuse_term = max(dot(L, N), 0.0);
  float specular_term = pow(max(dot(R, V), 0.0), 25.0);

  vec3 color = amb_term * uAColor + diffuse_term * uDColor + specular_term * uSColor;
  fragColor = vec4(color, 1.0); 
}`;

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

function initShaders(vertexShaderCode, fragShaderCode) {
  shaderProgram = gl.createProgram();

  var vertexShader = vertexShaderSetup(vertexShaderCode);
  var fragmentShader = fragmentShaderSetup(fragShaderCode);

  // attach the shaders
  gl.attachShader(shaderProgram, vertexShader);
  gl.attachShader(shaderProgram, fragmentShader);
  //link the shader program
  gl.linkProgram(shaderProgram);

  // check for compilation and linking status
  if (!gl.getProgramParameter(shaderProgram, gl.LINK_STATUS)) {
      console.log(gl.getShaderInfoLog(vertexShader));
      console.log(gl.getShaderInfoLog(fragmentShader));
  }

  //finally use the program.
  gl.useProgram(shaderProgram);

  return shaderProgram;
}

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

function initSphere(nslices, nstacks, radius) {
  var theta1, theta2;

  for (i = 0; i < nslices; i++) {
      spVerts.push(0);
      spVerts.push(-radius);
      spVerts.push(0);
  
      spNormals.push(0);
      spNormals.push(-1.0);
      spNormals.push(0);
  }

  for (j = 1; j < nstacks - 1; j++) {
      theta1 = (j * 2 * Math.PI) / nslices - Math.PI / 2;
      for (i = 0; i < nslices; i++) {
          theta2 = (i * 2 * Math.PI) / nslices;
          spVerts.push(radius * Math.cos(theta1) * Math.cos(theta2));
          spVerts.push(radius * Math.sin(theta1));
          spVerts.push(radius * Math.cos(theta1) * Math.sin(theta2));
  
          spNormals.push(Math.cos(theta1) * Math.cos(theta2));
          spNormals.push(Math.sin(theta1));
          spNormals.push(Math.cos(theta1) * Math.sin(theta2));
      }
  }

  for (i = 0; i < nslices; i++) {
      spVerts.push(0);
      spVerts.push(radius);
      spVerts.push(0);
  
      spNormals.push(0);
      spNormals.push(1.0);
      spNormals.push(0);
  }

  // setup the connectivity and indices
  for (j = 0; j < nstacks - 1; j++) {
      for (i = 0; i <= nslices; i++) {
          var mi = i % nslices;
          var mi2 = (i + 1) % nslices;
          var idx = (j + 1) * nslices + mi;
          var idx2 = j * nslices + mi;
          var idx3 = j * nslices + mi2;
          var idx4 = (j + 1) * nslices + mi;
          var idx5 = j * nslices + mi2;
          var idx6 = (j + 1) * nslices + mi2;
  
          spIndicies.push(idx);
          spIndicies.push(idx2);
          spIndicies.push(idx3);
          spIndicies.push(idx4);
          spIndicies.push(idx5);
          spIndicies.push(idx6);
      }
  }
}

function initSphereBuffer() {
  var nslices = 30; // use even number
  var nstacks = nslices / 2 + 1;
  var radius = 0.5;
  initSphere(nslices, nstacks, radius);

  spBuf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, spBuf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(spVerts), gl.STATIC_DRAW);
  spBuf.itemSize = 3;
  spBuf.numItems = nslices * nstacks;

  spNormalBuf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, spNormalBuf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(spNormals), gl.STATIC_DRAW);
  spNormalBuf.itemSize = 3;
  spNormalBuf.numItems = nslices * nstacks;

  spIndexBuf = gl.createBuffer();
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, spIndexBuf);
  gl.bufferData(
    gl.ELEMENT_ARRAY_BUFFER,
    new Uint32Array(spIndicies),
    gl.STATIC_DRAW
  );
  spIndexBuf.itemsize = 1;
  spIndexBuf.numItems = (nstacks - 1) * 6 * (nslices + 1);
}

function drawSphere(){
   gl.bindBuffer(gl.ARRAY_BUFFER, spBuf);
   gl.vertexAttribPointer(aPositionLocation, spBuf.itemSize, gl.FLOAT, false, 0, 0);

   gl.bindBuffer(gl.ARRAY_BUFFER, spNormalBuf);
   gl.vertexAttribPointer(aNormalLocation, spNormalBuf.itemSize, gl.FLOAT, false, 0, 0);

   gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, spIndexBuf);

   gl.uniformMatrix4fv(uMMatrixLocation, false, mMatrix);
   gl.uniformMatrix4fv(uVMatrixLocation, false, vMatrix);
   gl.uniformMatrix4fv(uPMatrixLocation, false, pMatrix);
   gl.uniform3fv(uLightPositionLocation, lightPosition);
   gl.uniform3fv(uAmbientColorLocation, aColor);
   gl.uniform3fv(uDiffuseColorLocation, dColor);
   gl.uniform3fv(uSpecularColorLocation, sColor);

   gl.drawElements(gl.TRIANGLES, spIndexBuf.numItems, gl.UNSIGNED_INT, 0);

}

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

////////////////////////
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

  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, cubeIndexBuf);

  gl.uniformMatrix4fv(uMMatrixLocation, false, mMatrix);
  gl.uniformMatrix4fv(uVMatrixLocation, false, vMatrix);
  gl.uniformMatrix4fv(uPMatrixLocation, false, pMatrix);

  gl.uniform3fv(uLightPositionLocation, lightPosition);
  gl.uniform3fv(uAmbientColorLocation, aColor);
  gl.uniform3fv(uDiffuseColorLocation, dColor);
  gl.uniform3fv(uSpecularColorLocation, sColor);

  gl.drawElements(gl.TRIANGLES, cubeIndexBuf.numItems, gl.UNSIGNED_SHORT, 0);
}


function onMouseDown(event) {
  document.addEventListener("mousemove", onMouseMove, false);
  document.addEventListener("mouseup", onMouseUp, false);
  document.addEventListener("mouseout", onMouseOut, false);

  if (
      event.layerX <= 1500 &&
      event.layerX >= 0 &&
      event.layerY <= 500 &&
      event.layerY >= 0
  ) {
      prevMouseX = event.clientX;
      prevMouseY = 500 - event.clientY;
  }
}

function onMouseMove(event) {
  // make mouse interaction only within canvas
  
  var mouseX = event.clientX;
  var diffX1 = mouseX - prevMouseX;
  prevMouseX = mouseX;

  var mouseY = 500 - event.clientY;
  var diffY2 = mouseY - prevMouseY;
  prevMouseY = mouseY;

  var yLim = event.layerY <= 500 && event.layerY >= 0;
  var xLim1 = event.layerX >= 0 && event.layerX <= 500;
  var xLim2 = event.layerX >= 500 && event.layerX <= 1000;
  var xLim3 = event.layerX >= 1000 && event.layerX <= 1500;
  
  if (xLim1 && yLim) {
      degree0 = degree0 + diffX1 / 5;
      degree1 = degree1 - diffY2 / 5;
  }
  else if (xLim2 && yLim) {
      degree2 = degree2 + diffX1 / 5;
      degree3 = degree3 - diffY2 / 5;
  }
  else if (xLim3 && yLim) {
      degree4 = degree4 + diffX1 / 5;
      degree5 = degree5 - diffY2 / 5;
  }
  drawScene();
}

function onMouseUp(event) {
  document.removeEventListener("mousemove", onMouseMove, false);
  document.removeEventListener("mouseup", onMouseUp, false);
  document.removeEventListener("mouseout", onMouseOut, false);
}

function onMouseOut(event) {
  document.removeEventListener("mousemove", onMouseMove, false);
  document.removeEventListener("mouseup", onMouseUp, false);
  document.removeEventListener("mouseout", onMouseOut, false);
}


function drawFirstViewport() {
  mat4.identity(vMatrix);
  vMatrix = mat4.lookAt(eyePos, COI, viewUp, vMatrix);

  mat4.identity(pMatrix);
  mat4.perspective(50, 1, 0.1, 1000, pMatrix);

  mat4.identity(mMatrix);
    
  mMatrix = mat4.rotate(mMatrix, degToRad(33+degree0), [0, 1, 0]);
  mMatrix = mat4.rotate(mMatrix, degToRad(11+degree1), [1, 0, 0]);
  mMatrix = mat4.rotate(mMatrix, degToRad(5), [0, 0, 1]);

  dColor = [0.7, 0.7, 0.5];

  pushMatrix(matrixStack, mMatrix);
  mMatrix = mat4.translate(mMatrix, [0, -0.23, 0]);
  mMatrix = mat4.scale(mMatrix, [0.47, 0.8, 0.5]);
  drawCube();
  mMatrix = popMatrix(matrixStack);

  dColor = [0, 0.3, 0.8];

  pushMatrix(matrixStack, mMatrix);
  mMatrix = mat4.translate(mMatrix, [0, 0.42, 0]);
  mMatrix = mat4.scale(mMatrix, [0.5, 0.5, 0.5]);
  drawSphere();
  mMatrix = popMatrix(matrixStack);  
}

function drawSecondViewport() {
  mat4.identity(vMatrix);
  vMatrix = mat4.lookAt(eyePos, COI, viewUp, vMatrix);

  mat4.identity(pMatrix);
  mat4.perspective(50, 1.0, 0.1, 1000, pMatrix);

  mat4.identity(mMatrix);

  mMatrix = mat4.rotate(mMatrix, degToRad(degree3), [1, 0, 0]);
  mMatrix = mat4.rotate(mMatrix, degToRad(degree2), [0, 1, 0]);

  mMatrix = mat4.scale(mMatrix, [0.25, 0.25, 0.25]);
  mMatrix = mat4.rotate(mMatrix, 1/2, [1, 0, 0]);
  mMatrix = mat4.rotate(mMatrix, 1/2, [0, 0, 1]);
  mMatrix = mat4.rotate(mMatrix, 1/5, [0, 1, 0]);
  mMatrix = mat4.translate(mMatrix, [1.28, 1.6, -0.19]);

  dColor = [0, 0.7, 0];
  drawCube(); 

  dColor = [0.7, 0.7, 0.7];
  pushMatrix(matrixStack, mMatrix);
  mMatrix = mat4.translate(mMatrix, [0, 1, 0]);
  drawSphere(); 
  mMatrix = popMatrix(matrixStack);

  mat4.identity(mMatrix);

  mMatrix = mat4.rotate(mMatrix, degToRad(degree3), [1, 0, 0]);
  mMatrix = mat4.rotate(mMatrix, degToRad(degree2), [0, 1, 0]);

  
  mMatrix = mat4.translate(mMatrix, [-0.36, -0.05, 0.1]);
  mMatrix = mat4.scale(mMatrix, [0.4, 0.4, 0.4]);
  mMatrix = mat4.rotate(mMatrix, 0.21, [1, 0, 0]);
  mMatrix = mat4.rotate(mMatrix, -0.4, [0, 0, 1]);
  mMatrix = mat4.rotate(mMatrix, -0.21, [0, 1, 0]);
  dColor = [0.7, 0.7, 0.7];

  pushMatrix(matrixStack, mMatrix);
  mMatrix = mat4.translate(mMatrix, [1.3, -0.2, 0]);
  mMatrix = mat4.scale(mMatrix, [1.75, 1.75, 1.75]);
  drawSphere(); 
  mMatrix = popMatrix(matrixStack);

  dColor = [0, 0.7, 0];
  drawCube(); 
  
  dColor = [0.7, 0.7, 0.7];
  pushMatrix(matrixStack, mMatrix);
  mMatrix = mat4.translate(mMatrix, [0, 1, 0]);
  drawSphere(); 
  mMatrix = popMatrix(matrixStack);
}

function drawThirdViewport() {
  
  mat4.identity(vMatrix);
  vMatrix = mat4.lookAt(eyePos, COI, viewUp, vMatrix);

  mat4.identity(pMatrix);
  mat4.perspective(50, 1.0, 0.1, 1000, pMatrix);

  mat4.identity(mMatrix);

  mMatrix = mat4.rotate(mMatrix, degToRad(degree4), [0, 1, 0]);
  mMatrix = mat4.rotate(mMatrix, degToRad(degree5), [1, 0, 0]);


  pushMatrix(matrixStack, mMatrix);
  mMatrix = mat4.scale(mMatrix, [1/2.87, 1/2.87, 1/2.87]);
  mMatrix = mat4.translate(mMatrix, [-1, -0.7, 1.2]);
  dColor = [0.3, 0.3, 0.7];
  drawSphere();
  mMatrix = popMatrix(matrixStack);

  pushMatrix(matrixStack, mMatrix);
  mMatrix = mat4.scale(mMatrix, [1/3, 1/3, 1/3]);
  mMatrix = mat4.translate(mMatrix, [1, -0.73, -0.602]);
  dColor = [0.1, 0.46, 0.5];
  drawSphere(); 
  mMatrix = popMatrix(matrixStack);
  

  pushMatrix(matrixStack, mMatrix);
  mMatrix = mat4.rotate(mMatrix, 0.8, [1, 1, 1]);
  mMatrix = mat4.rotate(mMatrix, -3/5, [0, 0, 1]);
  mMatrix = mat4.rotate(mMatrix, 0.12, [0, 1, 0]);
  mMatrix = mat4.rotate(mMatrix, -1/4, [1, 0, 0]);
  pushMatrix(matrixStack, mMatrix);
  mMatrix = mat4.translate(mMatrix, [0.01, -0.42, 0.13]);

  pushMatrix(matrixStack, mMatrix);
  mMatrix = mat4.scale(mMatrix, [1.38, 1/30, 1/4]);
  dColor = [0.6, 0.2, 0.07];
  drawCube(); 
  mMatrix = popMatrix(matrixStack);
  
  pushMatrix(matrixStack, mMatrix); 
  mMatrix = mat4.translate(mMatrix, [0, -0.20,0]); 
  mMatrix = mat4.scale(mMatrix, [0.38, 0.38, 0.38]);
  dColor = [0.01, 0.7, 0.15];
  drawSphere(); 
  mMatrix = popMatrix(matrixStack);
  mMatrix = popMatrix(matrixStack);
  mMatrix = popMatrix(matrixStack);


  pushMatrix(matrixStack, mMatrix);
  mMatrix = mat4.translate(mMatrix, [-0.35, -0.07, 0.46]);
  mMatrix = mat4.rotate(mMatrix, 0.8, [1, 1, 1]);
  mMatrix = mat4.rotate(mMatrix, -3/5, [0, 0, 1]);
  mMatrix = mat4.rotate(mMatrix, 0.12, [0, 1, 0]);
  mMatrix = mat4.rotate(mMatrix, -1/4, [1, 0, 0]);
  mMatrix = mat4.rotate(mMatrix, -1.57, [0, 1, 0]);
  pushMatrix(matrixStack, mMatrix);
  mMatrix = mat4.translate(mMatrix, [0, 0.185, 0]);
  mMatrix = mat4.scale(mMatrix, [1/2.857, 1/2.857, 1/2.857]);
  dColor = [0.69, 0, 0.69];
  drawSphere(); 
  mMatrix = popMatrix(matrixStack);

  pushMatrix(matrixStack, mMatrix);
  mMatrix = mat4.scale(mMatrix, [0.6, 0.03, 0.3]);
  dColor = [0.6, 0.7, 0.003];
  drawCube(); 
  mMatrix = popMatrix(matrixStack);
  mMatrix = popMatrix(matrixStack);

  pushMatrix(matrixStack, mMatrix);
  mMatrix = mat4.translate(mMatrix, [0.35, -0.07, -0.18]);
  mMatrix = mat4.rotate(mMatrix, 0.8, [1, 1, 1]);
  mMatrix = mat4.rotate(mMatrix, -3/5, [0, 0, 1]);
  mMatrix = mat4.rotate(mMatrix, 0.12, [0, 1, 0]);
  mMatrix = mat4.rotate(mMatrix, -1/4, [1, 0, 0]);
  mMatrix = mat4.rotate(mMatrix, -1.57, [0, 1, 0]);
  pushMatrix(matrixStack, mMatrix);
  mMatrix = mat4.translate(mMatrix, [0, 0.185, 0]);
  mMatrix = mat4.scale(mMatrix, [1/2.79, 1/2.79, 1/2.79]);
  dColor = [0.6, 0.5, 0.1];
  drawSphere();
  mMatrix = popMatrix(matrixStack);

  mMatrix = mat4.scale(mMatrix, [0.6, 0.03, 0.3]);
  dColor = [0.2, 0.6, 0.5];
  drawCube(); 
  mMatrix = popMatrix(matrixStack);

  pushMatrix(matrixStack, mMatrix);
  mMatrix = mat4.translate(mMatrix, [0.014, 0.3, 0.2]);
  mMatrix = mat4.rotate(mMatrix, 0.8, [1, 1, 1]);
  mMatrix = mat4.rotate(mMatrix, -3/5, [0, 0, 1]);
  mMatrix = mat4.rotate(mMatrix, 0.12, [0, 1, 0]);
  mMatrix = mat4.rotate(mMatrix, -1/4, [1, 0, 0]);
  
  pushMatrix(matrixStack, mMatrix);
  mMatrix = mat4.translate(mMatrix, [0, 0.215, 0]);
  mMatrix = mat4.scale(mMatrix, [0.4, 0.4, 0.4]);
  dColor = [0.5, 0.5, 2/3];
  drawSphere(); 
  mMatrix = popMatrix(matrixStack);

  mMatrix = mat4.scale(mMatrix, [1.36, 1/30, 1/4]);
  dColor = [0.6, 0.2, 0];
  drawCube(); 
  mMatrix = popMatrix(matrixStack);

};


function drawScene() {
    
    gl.enable(gl.SCISSOR_TEST);

    shaderProgram = flatShaderProgram;
    gl.useProgram(shaderProgram);

    gl.viewport(0, 0, 500, 500);
    gl.scissor(0, 0, 500, 500);

    gl.clearColor(0.85, 0.85, 0.95, 1.0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    aPositionLocation = gl.getAttribLocation(shaderProgram, "aPosition");
    aNormalLocation = gl.getAttribLocation(shaderProgram, "aNormal"); 
    uMMatrixLocation = gl.getUniformLocation(shaderProgram, "uMMatrix");
    uVMatrixLocation = gl.getUniformLocation(shaderProgram, "uVMatrix");
    uPMatrixLocation = gl.getUniformLocation(shaderProgram, "uPMatrix");
    uLightPositionLocation = gl.getUniformLocation(shaderProgram, 'uLightPosition');
    uAmbientColorLocation = gl.getUniformLocation(shaderProgram, 'uAColor');
    uDiffuseColorLocation = gl.getUniformLocation(shaderProgram, 'uDColor');
    uSpecularColorLocation = gl.getUniformLocation(shaderProgram, 'uSColor');

    gl.enableVertexAttribArray(aPositionLocation);
    gl.enableVertexAttribArray(aNormalLocation);

    initSphereBuffer();
    initCubeBuffer();

    gl.enable(gl.DEPTH_TEST);
    drawFirstViewport();

    shaderProgram = perVertShaderProgram;
    gl.useProgram(shaderProgram);

    gl.viewport(500, 0, 500, 500);
    gl.scissor(500, 0, 500, 500);

    gl.clearColor(0.95, 0.85, 0.85, 1.0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

    aPositionLocation = gl.getAttribLocation(shaderProgram, "aPosition");
    aNormalLocation = gl.getAttribLocation(shaderProgram, "aNormal"); 
    uMMatrixLocation = gl.getUniformLocation(shaderProgram, "uMMatrix");
    uVMatrixLocation = gl.getUniformLocation(shaderProgram, "uVMatrix");
    uPMatrixLocation = gl.getUniformLocation(shaderProgram, "uPMatrix");
    uLightPositionLocation = gl.getUniformLocation(shaderProgram, 'uLightPosition');
    uAmbientColorLocation = gl.getUniformLocation(shaderProgram, 'uAColor');
    uDiffuseColorLocation = gl.getUniformLocation(shaderProgram, 'uDColor');
    uSpecularColorLocation = gl.getUniformLocation(shaderProgram, 'uSColor');

    gl.enableVertexAttribArray(aPositionLocation);
    gl.enableVertexAttribArray(aNormalLocation);

    initSphereBuffer();
    initCubeBuffer();

    gl.enable(gl.DEPTH_TEST);
    drawSecondViewport();


    shaderProgram = perFragShaderProgram;
    gl.useProgram(shaderProgram);

    gl.viewport(1000, 0, 500, 500);
    gl.scissor(1000, 0, 500, 500);

    gl.clearColor(0.85, 0.95, 0.85, 1.0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

    aPositionLocation = gl.getAttribLocation(shaderProgram, "aPosition");
    aNormalLocation = gl.getAttribLocation(shaderProgram, "aNormal"); 
    uMMatrixLocation = gl.getUniformLocation(shaderProgram, "uMMatrix");
    uVMatrixLocation = gl.getUniformLocation(shaderProgram, "uVMatrix");
    uPMatrixLocation = gl.getUniformLocation(shaderProgram, "uPMatrix");
    uLightPositionLocation = gl.getUniformLocation(shaderProgram, 'uLightPosition');
    uAmbientColorLocation = gl.getUniformLocation(shaderProgram, 'uAColor');
    uDiffuseColorLocation = gl.getUniformLocation(shaderProgram, 'uDColor');
    uSpecularColorLocation = gl.getUniformLocation(shaderProgram, 'uSColor');

    gl.enableVertexAttribArray(aPositionLocation);
    gl.enableVertexAttribArray(aNormalLocation);

    initSphereBuffer();
    initCubeBuffer();

    gl.enable(gl.DEPTH_TEST);
    drawThirdViewport();

};



// This is the entry point from the html
function webGLStart() {
  var canvas = document.getElementById("canvasid");

  document.addEventListener("mousedown", onMouseDown, false);

  const lightSlider = document.getElementById("light");

  lightSlider.addEventListener("input", ({ target: { value } }) => {
    lightPosition = [parseFloat(value), 4.0, 4.0];
    drawScene();
  });

  const cameraSlider = document.getElementById("camera");

  cameraSlider.addEventListener("input", ({ target: { value } }) => {
    eyePos = [0, 0, parseFloat(value)];
    drawScene();
  });

  initGL(canvas);
  
  flatShaderProgram = initShaders(flatVertexShaderCode, flatFragShaderCode);
  perVertShaderProgram = initShaders(perVertVertexShaderCode, perVertFragShaderCode);
  perFragShaderProgram = initShaders(perFragVertexShaderCode, perFragFragShaderCode);

  drawScene();
}

