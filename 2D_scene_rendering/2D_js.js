var gl;
var color;
var animation;
var degree0 = 0;
var degree1 = 0;
var matrixStack = [];

// mMatrix is called the model matrix, transforms objects
// from local object space to world space.
var mMatrix = mat4.create();
var uMMatrixLocation;
var aPositionLocation;
var uColorLoc;
var mode = 'normal';

//Variables required for animating
var animation;
var time = 0;
var Increment = 0;
var direction = 1;
var Increment1 = 0;
var Increment2 = 0;
var direction_boat1 = 1;
var direction_boat2 = 1;
const angular_velocity = 0.05;

const vertexShaderCode = `#version 300 es
in vec2 aPosition;
uniform mat4 uMMatrix;

void main() {
  gl_Position = uMMatrix*vec4(aPosition,0.0,1.0);
  gl_PointSize = 3.0;
}`;

const fragShaderCode = `#version 300 es
precision mediump float;
out vec4 fragColor;

uniform vec4 color;

void main() {
  fragColor = color;
}`;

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

function initShaders() {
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

function initSquareBuffer() {
  // buffer for point locations
  const sqVertices = new Float32Array([
    0.5, 0.5, -0.5, 0.5, -0.5, -0.5, 0.5, -0.5,
  ]);
  sqVertexPositionBuffer = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, sqVertexPositionBuffer);
  gl.bufferData(gl.ARRAY_BUFFER, sqVertices, gl.STATIC_DRAW);
  sqVertexPositionBuffer.itemSize = 2;
  sqVertexPositionBuffer.numItems = 4;

  // buffer for point indices
  const sqIndices = new Uint16Array([0, 1, 2, 0, 2, 3]);
  sqVertexIndexBuffer = gl.createBuffer();
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, sqVertexIndexBuffer);
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, sqIndices, gl.STATIC_DRAW);
  sqVertexIndexBuffer.itemsize = 1;
  sqVertexIndexBuffer.numItems = 6;
}

function drawSquare(color, mMatrix) {
  gl.uniformMatrix4fv(uMMatrixLocation, false, mMatrix);

  // buffer for point locations
  gl.bindBuffer(gl.ARRAY_BUFFER, sqVertexPositionBuffer);
  gl.vertexAttribPointer(
    aPositionLocation,
    sqVertexPositionBuffer.itemSize,
    gl.FLOAT,
    false,
    0,
    0
  );

  // buffer for point indices
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, sqVertexIndexBuffer);
  gl.uniform4fv(uColorLoc, color);

  if (mode === 'normal') {
    gl.drawElements(gl.TRIANGLES, sqVertexIndexBuffer.numItems, gl.UNSIGNED_SHORT, 0);
  }
  else if (mode === 'wireframe') {
      gl.drawElements(gl.LINE_LOOP, sqVertexIndexBuffer.numItems, gl.UNSIGNED_SHORT, 0);
  }
  else if (mode === 'pointview') {
      gl.drawElements(gl.POINTS, sqVertexIndexBuffer.numItems, gl.UNSIGNED_SHORT, 0);
  }
}

function initTriangleBuffer() {
  // buffer for point locations
  const triangleVertices = new Float32Array([0.0, 0.5, -0.5, -0.5, 0.5, -0.5]);
  triangleBuf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, triangleBuf);
  gl.bufferData(gl.ARRAY_BUFFER, triangleVertices, gl.STATIC_DRAW);
  triangleBuf.itemSize = 2;
  triangleBuf.numItems = 3;

  // buffer for point indices
  const triangleIndices = new Uint16Array([0, 1, 2]);
  triangleIndexBuf = gl.createBuffer();
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, triangleIndexBuf);
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, triangleIndices, gl.STATIC_DRAW);
  triangleIndexBuf.itemsize = 1;
  triangleIndexBuf.numItems = 3;
}

function drawTriangle(color, mMatrix) {
  gl.uniformMatrix4fv(uMMatrixLocation, false, mMatrix);

  // buffer for point locations
  gl.bindBuffer(gl.ARRAY_BUFFER, triangleBuf);
  gl.vertexAttribPointer(
    aPositionLocation,
    triangleBuf.itemSize,
    gl.FLOAT,
    false,
    0,
    0
  );

  // buffer for point indices
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, triangleIndexBuf);
  gl.uniform4fv(uColorLoc, color);

  if (mode === 'normal') {
    gl.drawElements(gl.TRIANGLES, triangleIndexBuf.numItems, gl.UNSIGNED_SHORT, 0);
  }
  else if (mode === 'wireframe') {
      gl.drawElements(gl.LINE_LOOP, triangleIndexBuf.numItems, gl.UNSIGNED_SHORT, 0);
  }
  else if (mode === 'pointview') {
      gl.drawElements(gl.POINTS, triangleIndexBuf.numItems, gl.UNSIGNED_SHORT, 0);
  }
}

function initCircleBuffer(){
  const numTriangles = 100;
  const angleIncrement = (2*Math.PI)/numTriangles;
  const radius = 1;
  const centerX = 0;
  const centerY = 0;
  const vertices = [centerX, centerY];

  for(let i = 0; i < numTriangles; i++){
    const angle = i*angleIncrement;
    const x = centerX + radius*Math.cos(angle);
    const y = centerY + radius*Math.sin(angle);
    vertices.push(x,y);
  }

  const circleVertices = new Float32Array(vertices);
  circleBuf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, circleBuf);
  gl.bufferData(gl.ARRAY_BUFFER, circleVertices, gl.STATIC_DRAW);
  circleBuf.itemSize = 2;
  circleBuf.numItems = numTriangles + 1;

  const indices = [0, 1, numTriangles];
  for (let i = 0; i < numTriangles; i++){
    indices.push(0, i, i+1)
  }

  const circleIndices = new Uint16Array(indices);
  circleIndexBuf = gl.createBuffer();
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, circleIndexBuf);
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, circleIndices, gl.STATIC_DRAW);
  circleIndexBuf.itemsize = 1;
  circleIndexBuf.numItems = indices.length;
}

function drawCircle(color, mMatrix){
  gl.uniformMatrix4fv(uMMatrixLocation, false, mMatrix);
    // buffer for point locations
  gl.bindBuffer(gl.ARRAY_BUFFER, circleBuf);
  gl.vertexAttribPointer(aPositionLocation, circleBuf.itemSize, gl.FLOAT, false, 0, 0);

  // buffer for point indices
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, circleIndexBuf);
  gl.uniform4fv(uColorLoc, color);

  if (mode === 'normal') {
    gl.drawElements(gl.TRIANGLES, circleIndexBuf.numItems, gl.UNSIGNED_SHORT, 0);
  }
  else if (mode === 'wireframe') {
      gl.drawElements(gl.LINE_LOOP, circleIndexBuf.numItems, gl.UNSIGNED_SHORT, 0);
  }
  else if (mode === 'pointview') {
      gl.drawElements(gl.POINTS, circleIndexBuf.numItems, gl.UNSIGNED_SHORT, 0);
  }
}

function drawSky(){
  mat4.identity(mMatrix);
  pushMatrix(matrixStack, mMatrix);
  
  color = [0, 0, 0, 1];
  mMatrix = mat4.scale(mMatrix, [2, 2, 1]);
  drawSquare(color, mMatrix);

  mMatrix = popMatrix(matrixStack);
}

function drawMoon(){
  mat4.identity(mMatrix);
  pushMatrix(matrixStack, mMatrix);
  
  color = [1, 1, 1, 1];
  mMatrix = mat4.translate(mMatrix, [-0.71, 0.82, 0]);
  mMatrix = mat4.scale(mMatrix, [0.108, 0.108, 1]);
  drawCircle(color, mMatrix);

  mMatrix = popMatrix(matrixStack);
}

function drawRays(rot_angle){
  mat4.identity(mMatrix);
  pushMatrix(matrixStack, mMatrix);

  color = [1, 1, 1, 1];
  
  for(let i = 0; i < 8; i++){
    mMatrix = popMatrix(matrixStack);
    pushMatrix(matrixStack, mMatrix);
    mMatrix = mat4.translate(mMatrix, [-0.71, 0.82, 0]);
    mMatrix = mat4.rotate(mMatrix, degToRad(45)*i + rot_angle, [0, 0, 1]);
    mMatrix = mat4.scale(mMatrix, [0.14, 0.14/20, 1]);
    mMatrix = mat4.translate(mMatrix, [0.5,0,0]);
    drawSquare(color, mMatrix);
  }

  mMatrix = popMatrix(matrixStack);
}

function drawClouds(x_shift, y_shift, color, k){
  mat4.identity(mMatrix);
  pushMatrix(matrixStack, mMatrix);
  
  //shifting
  mMatrix = mat4.translate(mMatrix, [x_shift, y_shift, 0]);
  mMatrix = mat4.scale(mMatrix, [0.18*k, 0.108*k, 1]);
  drawCircle(color, mMatrix);

  mMatrix = popMatrix(matrixStack);
}

function drawStars(x_shift, y_shift, k){
  mat4.identity(mMatrix);
  color = [0.992, 0.992, 0.992, 1];

  //shifting
  mMatrix = mat4.translate(mMatrix, [x_shift, y_shift, 0]);
  mMatrix = mat4.scale(mMatrix, [0.02*k, 0.02*k, 1]);
  
  pushMatrix(matrixStack, mMatrix);
  drawSquare(color, mMatrix);

  for(let i = 0; i < 4; i++){
    mMatrix = popMatrix(matrixStack);
    pushMatrix(matrixStack, mMatrix);
    mMatrix = mat4.rotate(mMatrix, degToRad(90)*i, [0,0,1]);
    mMatrix = mat4.scale(mMatrix, [1, 3.5, 1]);
    mMatrix = mat4.translate(mMatrix, [0, 0.5, 0]);
    drawTriangle(color, mMatrix);
  }

  mMatrix = popMatrix(matrixStack);
}

function drawMountain1(x_shift, y_shift, k){
  color1 = [0.569, 0.475, 0.341, 1];

  mat4.identity(mMatrix);
  pushMatrix(matrixStack, mMatrix);
  
  mMatrix = mat4.translate(mMatrix, [x_shift, y_shift, 0]);
  mMatrix = mat4.rotate(mMatrix, 0.08, [0, 0, 1])
  mMatrix = mat4.scale(mMatrix, [k*1.2, k*0.30, 1.0]);
  drawTriangle(color1, mMatrix);

  mMatrix = popMatrix(matrixStack);
}

function drawMountain2(x_shift, y_shift, k){
  //dark brown part in 2 mountains
  color = [0.478, 0.369, 0.275, 1];

  mat4.identity(mMatrix);
  pushMatrix(matrixStack, mMatrix);
  mMatrix = mat4.translate(mMatrix, [x_shift, y_shift, 0]);
  mMatrix = mat4.rotate(mMatrix, -2.59, [0, 0, 1]);
  mMatrix = mat4.scale(mMatrix, [k*1.2, k*0.20/1.4, 1.0]);
  drawTriangle(color, mMatrix);
  mMatrix = popMatrix(matrixStack);

}

function drawGrass(){
  mat4.identity(mMatrix);
  pushMatrix(matrixStack, mMatrix);
  
  color = [0.404, 0.882, 0.549, 1];
  mMatrix = mat4.scale(mMatrix, [2, 1, 1]);
  mMatrix = mat4.translate(mMatrix, [0, -0.5, 0]);
  drawSquare(color, mMatrix);

  mMatrix = popMatrix(matrixStack);

  drawPath();
}

function drawRiver(){
  mat4.identity(mMatrix);
  pushMatrix(matrixStack, mMatrix);
  
  color = [0.169, 0.388, 0.965, 1];
  mMatrix = mat4.scale(mMatrix, [2, 0.2, 1]);
  mMatrix = mat4.translate(mMatrix, [0, -0.65, 0]);
  drawSquare(color, mMatrix);

  mMatrix = popMatrix(matrixStack);

  //white lines
  color = [0.604, 0.733, 0.969, 1];
  mMatrix = mat4.scale(mMatrix, [0.75*0.5, 0.01*0.5, 1]);
  pushMatrix(matrixStack, mMatrix);

    mMatrix = mat4.translate(mMatrix, [0,-15,0]);
    drawSquare(color, mMatrix);
    mMatrix = popMatrix(matrixStack);
    pushMatrix(matrixStack, mMatrix);
    mMatrix = mat4.translate(mMatrix, [-1.8,-25,0]);
    drawSquare(color, mMatrix);
    mMatrix = popMatrix(matrixStack);
    pushMatrix(matrixStack, mMatrix);
    mMatrix = mat4.translate(mMatrix, [1.8, -38, 0]);
    drawSquare(color, mMatrix);
  
  popMatrix(matrixStack);  
}

function drawTree(x_shift, y_shift, k){
  mat4.identity(mMatrix);

  color1 = [0.506, 0.792, 0.38, 1];
  color2 = [0.408, 0.69, 0.349, 1];
  color3 = [0.263, 0.588, 0.337, 1];
  color4 = [0.467, 0.31, 0.302, 1];

  //shifting
  mMatrix = mat4.scale(mMatrix, [k, k, 1]);
  mMatrix = mat4.translate(mMatrix, [x_shift, y_shift, 0]);
  pushMatrix(matrixStack, mMatrix); //

  //bark
  mMatrix = mat4.scale(mMatrix, [0.15, 0.75, 1])
  mMatrix = mat4.translate(mMatrix, [0, -1.555, 0]);
  drawSquare(color4, mMatrix);

  //leaves
  mMatrix = popMatrix(matrixStack)
  mMatrix = mat4.scale(mMatrix, [1.3, 1, 1]);
  pushMatrix(matrixStack, mMatrix);

    mMatrix = mat4.translate(mMatrix, [0, -0.2, 0]);
    pushMatrix(matrixStack, mMatrix);

      mMatrix = mat4.translate(mMatrix, [0, -0.2, 0]);
      mMatrix = mat4.scale(mMatrix, [0.8,0.8,1])
      drawTriangle(color3, mMatrix);

      mMatrix = popMatrix(matrixStack); //
      mMatrix = mat4.scale(mMatrix, [0.9,0.9,1])
      drawTriangle(color2, mMatrix);


    mMatrix = popMatrix(matrixStack);
    drawTriangle(color1, mMatrix);

}

function drawBoat(x_shift, y_shift, k, t_color){
  mat4.identity(mMatrix);

  color1 = [0, 0, 0, 1];
  color2 = t_color; 
  color3 = [0.8, 0.8, 0.8, 1];

  //shifting
  mMatrix = mat4.translate(mMatrix, [x_shift, y_shift, 0]);
  mMatrix = mat4.scale(mMatrix, [k*0.1, k*0.06, 1]);
  pushMatrix(matrixStack, mMatrix); //

  //black parts
  //pole
  mMatrix = mat4.translate(mMatrix, [0, 2.5, 0]);
  mMatrix = mat4.scale(mMatrix, [0.1, 4, 1]);
  drawSquare(color1, mMatrix);
  mMatrix = popMatrix(matrixStack);

  //rope
  pushMatrix(matrixStack, mMatrix);
  mMatrix = mat4.translate(mMatrix, [-0.65, 2.3, 0]);
  mMatrix = mat4.rotate(mMatrix, -6.6, [0, 0, 1]);
  mMatrix = mat4.scale(mMatrix, [0.05, 3.9, 1]);
  drawSquare(color1, mMatrix);

  //white square - body
  mMatrix = popMatrix(matrixStack);
  pushMatrix(matrixStack, mMatrix);
  mMatrix = mat4.scale(mMatrix, [2, 1, 1]);
  drawSquare(color3, mMatrix);
  
  //white triangles - body
  mMatrix = popMatrix(matrixStack);
  pushMatrix(matrixStack, mMatrix);
  mMatrix = mat4.translate(mMatrix, [-1, 0, 0]);
  mMatrix = mat4.rotate(mMatrix, -3.14, [0, 0, 1]);
  drawTriangle(color3, mMatrix);

  mMatrix = popMatrix(matrixStack);
  pushMatrix(matrixStack, mMatrix);
  mMatrix = mat4.translate(mMatrix, [1, 0, 0]);
  mMatrix = mat4.rotate(mMatrix, -3.14, [0, 0, 1]);
  drawTriangle(color3, mMatrix);

  //red triangle - flag
  mMatrix = popMatrix(matrixStack);
  pushMatrix(matrixStack, mMatrix);
  mMatrix = mat4.scale(mMatrix, [2/1.05, 3.33/1.05, 1.0]);
  mMatrix = mat4.translate(mMatrix, [0.53, 0.8, 0]);
  mMatrix = mat4.rotate(mMatrix, 3.14 + 1.57, [0, 0, 1]);
  drawTriangle(color2, mMatrix);

  mMatrix = popMatrix(matrixStack);
}

function drawPath(){

  mat4.identity(mMatrix);
  pushMatrix(matrixStack, mMatrix);
  color = [0.467, 0.69, 0.278, 1];
  mMatrix = mat4.translate(mMatrix, [0.55, -0.8, 0]);
  mMatrix = mat4.rotate(mMatrix, 7.19, [0, 0, 1]);
  mMatrix = mat4.scale(mMatrix, [2.2, 2, 1.0]);
  drawTriangle(color, mMatrix);
  mMatrix = popMatrix(matrixStack);

}

function drawBushes(x_shift, y_shift, k, rot_angle){
  mat4.identity(mMatrix);

  color1 = [0.169, 0.388, 0.094, 1];
  color2 = [0.31, 0.686, 0.196, 1];
  color3 = [0.263, 0.588, 0.165, 1];

  //shifting
  mMatrix = mat4.translate(mMatrix, [x_shift, y_shift, 0]);
  mMatrix = mat4.scale(mMatrix, [k, k, 1]);
  mMatrix = mat4.rotate(mMatrix, rot_angle, [0,0,1])
  pushMatrix(matrixStack, mMatrix); //

  mMatrix = mat4.scale(mMatrix, [0.075*1.08, 0.06*1.08, 1.0]);
  pushMatrix(matrixStack, mMatrix);

  //left circle
  mMatrix = mat4.translate(mMatrix, [1.9, -0.25, 0]);
  drawCircle(color1, mMatrix);

  //right circle
  mMatrix = popMatrix(matrixStack);
  mMatrix = mat4.translate(mMatrix, [-1.9, -0.25, 0]);
  drawCircle(color2, mMatrix);

  //middle circle
  mMatrix = popMatrix(matrixStack);
  pushMatrix(matrixStack, mMatrix);
  mMatrix = mat4.scale(mMatrix, [0.13, 0.09, 1.0]);
  drawCircle(color3, mMatrix);

  mMatrix = popMatrix(matrixStack);
}

function drawWindmill(x_shift, y_shift, k, rot_angle){
  mat4.identity(mMatrix);

  color1 = [0.2, 0.196, 0.192, 1];
  color2 = [0.698, 0.698, 0.22, 1];
  color3 = [0, 0, 0, 1];

  //shifting
  mMatrix = mat4.translate(mMatrix, [x_shift, y_shift, 0]);
  mMatrix = mat4.scale(mMatrix, [k, k, 1]);
  pushMatrix(matrixStack, mMatrix); //

  //stand
  mMatrix = mat4.scale(mMatrix, [0.06/2, 1/2, 1]);
  drawSquare(color1, mMatrix);

  //fins
  mMatrix = popMatrix(matrixStack);
  pushMatrix(matrixStack, mMatrix);
  mMatrix = mat4.translate(mMatrix, [0, 0.25, 0]);
  mMatrix = mat4.rotate(mMatrix, 1.57 + rot_angle, [0,0,1]);
  mMatrix = mat4.scale(mMatrix, [0.3*k/4,1*k/4,1]);
  mMatrix = mat4.translate(mMatrix, [0, -0.4, 0]);
  drawTriangle(color2, mMatrix);

  mMatrix = popMatrix(matrixStack);
  pushMatrix(matrixStack, mMatrix);
  mMatrix = mat4.translate(mMatrix, [0, 0.25, 0]);
  mMatrix = mat4.rotate(mMatrix, rot_angle, [0,0,1]);
  mMatrix = mat4.scale(mMatrix, [0.3*k/4,1*k/4,1]);
  mMatrix = mat4.translate(mMatrix, [0, -0.4, 0]);
  drawTriangle(color2, mMatrix);

  mMatrix = popMatrix(matrixStack);
  pushMatrix(matrixStack, mMatrix);
  mMatrix = mat4.translate(mMatrix, [0, 0.25, 0]);
  mMatrix = mat4.rotate(mMatrix, 3*1.57 + rot_angle, [0,0,1]);
  mMatrix = mat4.scale(mMatrix, [0.3*k/4,1*k/4,1]);
  mMatrix = mat4.translate(mMatrix, [0, -0.4, 0]);
  drawTriangle(color2, mMatrix);

  mMatrix = popMatrix(matrixStack);
  pushMatrix(matrixStack, mMatrix);
  mMatrix = mat4.translate(mMatrix, [0, 0.25, 0]);
  mMatrix = mat4.rotate(mMatrix, 2*1.57 + rot_angle, [0,0,1]);
  mMatrix = mat4.scale(mMatrix, [0.3*k/4,1*k/4,1]);
  mMatrix = mat4.translate(mMatrix, [0, -0.4, 0]);
  drawTriangle(color2, mMatrix);
  
  
  //circle
  mMatrix = popMatrix(matrixStack);
  pushMatrix(matrixStack, mMatrix);
  mMatrix = mat4.translate(mMatrix, [0, 0.25, 0]);
  mMatrix = mat4.scale(mMatrix, [0.025,0.025,1]);
  drawCircle(color3, mMatrix);
}

function drawHouse(){
  mat4.identity(mMatrix);

  // base
  pushMatrix(matrixStack, mMatrix);
  color = [0.898, 0.898, 0.898, 1];
  mMatrix = mat4.translate(mMatrix, [-0.57, -0.525, 0]);
  mMatrix = mat4.scale(mMatrix, [0.5, 0.22, 1.0]);
  drawSquare(color, mMatrix);
  mMatrix = popMatrix(matrixStack);

  // windows
  pushMatrix(matrixStack, mMatrix);
  color = [0.867, 0.71, 0.235, 1];
  mMatrix = mat4.translate(mMatrix, [-0.72, -0.47, 0]);
  mMatrix = mat4.scale(mMatrix, [0.07, 0.07, 1.0]);
  drawSquare(color, mMatrix);
  mMatrix = popMatrix(matrixStack);

  pushMatrix(matrixStack, mMatrix);
  mMatrix = mat4.translate(mMatrix, [-0.42, -0.47, 0]);
  mMatrix = mat4.scale(mMatrix, [0.07, 0.07, 1.0]);
  drawSquare(color, mMatrix);
  mMatrix = popMatrix(matrixStack);

  // door
  pushMatrix(matrixStack, mMatrix);
  mMatrix = mat4.translate(mMatrix, [-0.57, -0.56, 0]);
  mMatrix = mat4.scale(mMatrix, [0.07, 0.15, 1.0]);
  drawSquare(color, mMatrix);
  mMatrix = popMatrix(matrixStack);

  // roof
  pushMatrix(matrixStack, mMatrix);
  color = [0.929, 0.357, 0.165, 1];
  mMatrix = mat4.translate(mMatrix, [-0.57, -0.3, 0]);
  mMatrix = mat4.scale(mMatrix, [0.4, 0.24, 1.0]);
  drawSquare(color, mMatrix);
  mMatrix = popMatrix(matrixStack);

  pushMatrix(matrixStack, mMatrix);
  mMatrix = mat4.translate(mMatrix, [-0.77, -0.3, 0]);
  mMatrix = mat4.scale(mMatrix, [0.25, 0.24, 1.0]);
  drawTriangle(color, mMatrix);
  mMatrix = popMatrix(matrixStack);

  pushMatrix(matrixStack, mMatrix);
  mMatrix = mat4.translate(mMatrix, [-0.37, -0.3, 0]);
  mMatrix = mat4.scale(mMatrix, [0.25, 0.24, 1.0]);
  drawTriangle(color, mMatrix);
  mMatrix = popMatrix(matrixStack);

  
}

function drawWheel(x_shift){

  color4 = [0, 0, 0, 1];
  color5 = [0.5, 0.5, 0.5, 1];

  mat4.identity(mMatrix);
  //shifting
  mMatrix = mat4.translate(mMatrix, [x_shift, 0, 0]);
  mMatrix = mat4.translate(mMatrix, [-0.63, -0.87, 0]);

  //black part 
  pushMatrix(matrixStack, mMatrix);
  mMatrix = mat4.scale(mMatrix, [0.4/10, 0.4/10, 1.0]);
  drawCircle(color4, mMatrix);

  //grey part
  mMatrix = popMatrix(matrixStack);
  pushMatrix(matrixStack, mMatrix);
  mMatrix = mat4.scale(mMatrix, [0.3/10, 0.3/10, 1.0]);
  drawCircle(color5, mMatrix);

  mMatrix = popMatrix(matrixStack);
}

function drawCar(){
  mat4.identity(mMatrix);
  color1 = [0.22, 0.494, 0.871, 1];
  color2 = [0.118, 0.298, 0.675, 1];
  color3 = [0.8, 0.8, 0.894, 1];

  mMatrix = mat4.translate(mMatrix, [-0.5, 0, 0]);
  pushMatrix(matrixStack, mMatrix);


  //drawing upper body
  mMatrix = popMatrix(matrixStack);
  pushMatrix(matrixStack, mMatrix);
  mMatrix = mat4.translate(mMatrix, [0, -0.75, 0]);
  mMatrix = mat4.scale(mMatrix, [1.6/10, 1/10, 1/10]);
  drawCircle(color2, mMatrix);
  mMatrix = mat4.scale(mMatrix, [1.2,1,1]);
  drawSquare(color3, mMatrix);

  // drawing wheels
  drawWheel(0.02);
  drawWheel(0.25);

  //drawing lower body
  mMatrix = popMatrix(matrixStack);
  mMatrix = mat4.translate(mMatrix, [0, -0.8, 0]);
  pushMatrix(matrixStack, mMatrix);
  mMatrix = mat4.scale(mMatrix, [0.39, 0.1, 1.0]);
  drawSquare(color1, mMatrix);

    mMatrix = popMatrix(matrixStack);
    pushMatrix(matrixStack, mMatrix);
    mMatrix = mat4.translate(mMatrix, [-0.195, 0, 0]);
    mMatrix = mat4.scale(mMatrix, [0.1, 0.1, 1.0]);
    drawTriangle(color1, mMatrix);

    mMatrix = popMatrix(matrixStack);
    pushMatrix(matrixStack, mMatrix);
    mMatrix = mat4.translate(mMatrix, [0.195, 0, 0]);
    mMatrix = mat4.scale(mMatrix, [0.1, 0.1, 1.0]);
    drawTriangle(color1, mMatrix);

  mMatrix = popMatrix(matrixStack);
}


function drawScene() {
  gl.viewport(0, 0, gl.viewportWidth, gl.viewportHeight);

  if (animation) {
    window.cancelAnimationFrame(animation);
  } 

  function animate() {
    gl.clearColor(0.8, 1, 1, 1);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    drawSky();
    drawRays((angular_velocity*time*0.3)%360); //angular velocity set for rotation
    drawMoon();

    drawStars(0.3, 0.8, 0.9 + Increment);
    drawStars(0.5, 0.9, 0.4 + Increment);
    drawStars(-0.3, 0.75, 0.5 + Increment);
    drawStars(-0.15, 0.625, 0.5 + Increment);
    drawStars(-0.2, 0.5, 0.35 + Increment);

    Increment += 0.01*direction; //controls scale of star
    //sets barrier to scaling value
    if(Increment >= 0.1){
      direction = -1;
    }
    else if(Increment <= -0.1){
      direction = 1;
    }

    drawClouds(-0.85,0.57, [0.698, 0.698, 0.698, 1],1);
    drawClouds(-0.65,0.55, [1, 1, 1, 1], 0.8);
    drawClouds(-0.46, 0.55, [0.8, 0.8, 0.8, 1], 0.55);

    drawMountain1(0, 0.10, 1.2);
    drawMountain1(-0.7, 0.08, 0.7);
    drawMountain1(0.8, 0.07, 0.6);
    drawMountain2(-0.49, -0.095, 1);
    drawMountain2(-1.05, -0.085,0.7);

    drawGrass();
    drawTree(2.5,1.5,0.32);
    drawTree(1.4,1.485,0.375);
    drawTree(0.8,1.5,0.28);
    drawBushes(0, -1.03, 1.3, -0.07);
    drawBushes(1,-0.4,1, 0);
    drawBushes(-0.19, -0.56, 0.8, 0);
    drawBushes(-0.86, -0.57, 0.7, 0);

    drawRiver();
    drawBoat(0 + Increment2, -0.06, 0.5, [0.455, 0.169, 0.655, 1]);
    drawBoat(0 + Increment1, -0.125, 1, [0.918, 0.2, 0.137, 1]);

    Increment1 += 0.0025*direction_boat1; //displacement of boat1
    //checks for collision with wall
    if(Increment1 >= 0.82){
      direction_boat1 = -1;
    }
    else if(Increment1 <= -0.82){
      direction_boat1 = 1;
    }

    Increment2 += 0.0025*direction_boat2; //displacement of boat2
    //checks for collision with wall
    if(Increment2 >= 0.9){
      direction_boat2 = -1;
    }
    else if(Increment2 <= -0.9){
      direction_boat2 = 1;
    }
    
    drawWindmill(0.5, -0.12, 0.6, (-angular_velocity*time)%360); //angular velocity set for rotation
    drawWindmill(0.65, -0.2, 1, (-angular_velocity*time)%360);
    
    drawHouse();
    drawCar();

    // Request the next animation frame
    animation = window.requestAnimationFrame(animate);
    time += 1; //time variable to calculate angles
  }
  animate();
}

function webGLStart() {
  var canvas = document.getElementById("scenery");
  initGL(canvas);
  shaderProgram = initShaders();

  //get locations of attributes declared in the vertex shader
  const aPositionLocation = gl.getAttribLocation(shaderProgram, "aPosition");

  uMMatrixLocation = gl.getUniformLocation(shaderProgram, "uMMatrix");

  //enable the attribute arrays
  gl.enableVertexAttribArray(aPositionLocation);

  uColorLoc = gl.getUniformLocation(shaderProgram, "color");

  initSquareBuffer();
  initTriangleBuffer();
  initCircleBuffer();

  drawScene();
}

function changeView(m) {
  mode = m;
  drawScene();
}
