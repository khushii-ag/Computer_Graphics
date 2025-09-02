var gl;
var canvas;
var matrixStack = [];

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
var uLightPositionLocation 
var uAmbientColorLocation; 
var uDiffuseColorLocation; 
var uSpecularColorLocation; 

var ratioLocation;
var uEyePosLocation;
var uRefractLocation;

var vMatrix = mat4.create(); // view matrix
var mMatrix = mat4.create(); // model matrix
var pMatrix = mat4.create(); //projection matrix
var uNormalMatrix = mat3.create(); // normal matrix //----------------------------------------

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

var objVertexPositionBuffer;
var objVertexNormalBuffer;
var objVertexIndexBuffer;
var objVertexTextureBuffer;

var uTextureLocation;
var uCubeTextureLocation;

//all textures
var cubeMapPath = "";
var texture_wood = "texture_and_other_files/wood_texture.jpg";
var texture_earth = "texture_and_other_files/earthmap.jpg";
var texture_fence = "texture_and_other_files/fence_alpha.png";
var field_negx = "texture_and_other_files/Field/negx.jpg";
var field_negy = "texture_and_other_files/Field/negy.jpg";
var field_negz = "texture_and_other_files/Field/negz.jpg";
var field_posx = "texture_and_other_files/Field/posx.jpg";
var field_posy = "texture_and_other_files/Field/posy.jpg";
var field_posz = "texture_and_other_files/Field/posz.jpg";
teapot_json = "texture_and_other_files/teapot.json";

var lightPosition = [-3.0, 4.0, 4.0]; 
var aColor = [0.0, 0.0, 0.0]; 
var dColor = [0.0, 0.0, 0.0]; 
var sColor = [1.0, 1.0, 1.0]; 
var ratios = [0.0, 1.0, 0.0];
var refract = 0;

var startEyePos = [0.0, 1.0, 3.0];
var eyePos = [0.0, 1.0, 3.0]; // camera/eye position
var COI = [0.0, 0.0, 0.0]; //
var viewUp = [0.0, 1.0, 0.0]; //
var animation;

var xCam = 0;
var yCam = 0;
var zCam = 0;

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

function onMouseDown(event) {
    document.addEventListener("mousemove", onMouseMove, false);
    document.addEventListener("mouseup", onMouseUp, false);
    document.addEventListener("mouseout", onMouseOut, false);
  
    if (
      event.layerX <= canvas.width &&
      event.layerX >= 0 &&
      event.layerY <= canvas.height &&
      event.layerY >= 0
    ) {
      prevMouseX = event.clientX;
      prevMouseY = canvas.height - event.clientY;
    }
}
  
function onMouseMove(event) {
    // make mouse interaction only within canvas
    if (
      event.layerX <= canvas.width &&
      event.layerX >= 0 &&
      event.layerY <= canvas.height &&
      event.layerY >= 0
    ) {
      var mouseX = event.clientX;
      var diffX = mouseX - prevMouseX;
      zAngle = zAngle + diffX / 5;
      prevMouseX = mouseX;
  
      var mouseY = canvas.height - event.clientY;
      var diffY = mouseY - prevMouseY;
      yAngle = yAngle - diffY / 5;
      prevMouseY = mouseY;
  
      drawScene();
    }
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

const vertexShaderCode = `#version 300 es
in vec3 aPosition;
in vec3 aNormal;
in vec2 aTexCoords;

uniform mat4 uMMatrix;
uniform mat4 uPMatrix;
uniform mat4 uVMatrix;
uniform vec3 uLightPosition;

out vec3 PosEyeSpace; //
out vec3 worldPosition;
out vec3 worldNormal;
out vec3 N;
out vec3 L;
out vec3 V;
out vec2 fragTexCoord;

void main() {

  PosEyeSpace = (uVMatrix * uMMatrix * vec4(aPosition, 1.0)).xyz;
  
  //calculating vectors for light
  mat3 uNMatrix = transpose(inverse(mat3(uVMatrix * uMMatrix)));
  N = normalize(uNMatrix * aNormal);
  vec4 LightViewSpace = uVMatrix * vec4(uLightPosition, 1);
  L = normalize(vec3(LightViewSpace) - PosEyeSpace);
  V = normalize(-PosEyeSpace);

  //calculation vectors for env reflection
  mat4 uWNMatrix = transpose(inverse(uMMatrix));
  worldPosition = mat3(uMMatrix) * aPosition;
  worldNormal = normalize(mat3(uWNMatrix) * aNormal);

  // pass texture coordinate to frag shader
  fragTexCoord = aTexCoords;

  // calculate clip space position
  gl_Position =  uPMatrix * uVMatrix * uMMatrix * vec4(aPosition,1.0);
}`;

const fragShaderCode = `#version 300 es
precision highp float;

in vec2 fragTexCoord;
in vec3 N; 
in vec3 L; 
in vec3 V; 
in vec3 worldPosition;
in vec3 worldNormal;

uniform sampler2D imageTexture;
uniform samplerCube cubeMap;
uniform vec3 uAColor; 
uniform vec3 uDColor; 
uniform vec3 uSColor; 
uniform vec3 uRatios;
uniform vec3 uEyePos;
uniform float uRefract;

out vec4 fragColor;

void main() {
  vec3 R = normalize(reflect(-L, N));

  // Compute Phong shading
  float amb_term = 0.15;
  float diffuse_term = max(dot(L, N), 0.0);
  float specular_term = pow(max(dot(R, V), 0.0), 25.0);
  vec3 phong = amb_term * uAColor + diffuse_term * uDColor + specular_term * uSColor;
  vec4 phongColor = vec4(phong, 1.0);

  //Compute Environment Mapping
  vec3 eyeToSurfaceDir = normalize(worldPosition - uEyePos);
  vec3 directionReflection = vec3(0.0, 0.0, 0.0); 
  if(uRefract == 1.0){
      directionReflection = refract(eyeToSurfaceDir, worldNormal, 0.99);

  }
  else{
      directionReflection = reflect(eyeToSurfaceDir, worldNormal);
  }
  vec4 cubeMapCol = texture(cubeMap, directionReflection);

  //look up texture color
  vec4 textureColor =  texture(imageTexture, fragTexCoord); 
  if(textureColor.a <= 0.1){
      discard;
  }
  else{
      fragColor = uRatios[0]*phongColor + uRatios[1]*textureColor + uRatios[2]*cubeMapCol;
  }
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

function initShaders(){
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

function initCubeMap() {
    const faceImages = [
      {
        target: gl.TEXTURE_CUBE_MAP_POSITIVE_X,
        url: cubeMapPath.concat("texture_and_other_files/Field/posx.jpg"),
      },
      {
        target: gl.TEXTURE_CUBE_MAP_NEGATIVE_X,
        url: cubeMapPath.concat("texture_and_other_files/Field/negx.jpg"),
      },
      {
        target: gl.TEXTURE_CUBE_MAP_POSITIVE_Y,
        url: cubeMapPath.concat("texture_and_other_files/Field/posy.jpg"),
      },
      {
        target: gl.TEXTURE_CUBE_MAP_NEGATIVE_Y,
        url: cubeMapPath.concat("texture_and_other_files/Field/negy.jpg"),
      },
      {
        target: gl.TEXTURE_CUBE_MAP_POSITIVE_Z,
        url: cubeMapPath.concat("texture_and_other_files/Field/posz.jpg"),
      },
      {
        target: gl.TEXTURE_CUBE_MAP_NEGATIVE_Z,
        url: cubeMapPath.concat("texture_and_other_files/Field/negz.jpg"),
      },
    ];
    cubeMapTexture = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_CUBE_MAP, cubeMapTexture);
  
    faceImages.forEach((face) => {
      const { target, url } = face;
  
      // Upload the canvas to the cubemap face.
      const level = 0;
      const internalFormat = gl.RGBA;
      const width = 512;
      const height = 512;
      const format = gl.RGBA;
      const type = gl.UNSIGNED_BYTE;
  
      gl.texImage2D(
        target,
        level,
        internalFormat,
        width,
        height,
        0,
        format,
        type,
        null
      );
  
      const image = new Image();
      image.src = url;
      image.addEventListener("load", function () {
        gl.bindTexture(gl.TEXTURE_CUBE_MAP, cubeMapTexture);
        gl.texImage2D(target, level, internalFormat, format, type, image);
        gl.generateMipmap(gl.TEXTURE_CUBE_MAP);
        drawScene();
      });
    });
  
    gl.generateMipmap(gl.TEXTURE_CUBE_MAP);
    gl.texParameteri(
      gl.TEXTURE_CUBE_MAP,
      gl.TEXTURE_MIN_FILTER,
      gl.LINEAR_MIPMAP_LINEAR
    );
    gl.bindTexture(gl.TEXTURE_CUBE_MAP, null);
}

// New sphere initialization function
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
  
function drawSphere(color, sampleTexture, unit, number) {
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

    gl.uniform3fv(uLightPositionLocation, lightPosition);
    gl.uniform3fv(uAmbientColorLocation, aColor);
    gl.uniform3fv(uDiffuseColorLocation, dColor);
    gl.uniform3fv(uSpecularColorLocation, sColor);

    gl.uniform3fv(ratioLocation, ratios);
    gl.uniform3fv(uEyePosLocation, eyePos);
    gl.uniform1f(uRefractLocation, refract);
  
    gl.activeTexture(gl.TEXTURE10); // set texture unit 0 to use
    gl.bindTexture(gl.TEXTURE_CUBE_MAP, cubeMapTexture); // bind the texture object to the texture unit
    gl.uniform1i(uCubeTextureLocation, 10); // pass the texture unit to the shader

    // for texture binding
    gl.activeTexture(unit); // set texture unit 0 to use
    gl.bindTexture(gl.TEXTURE_2D, sampleTexture); // bind the texture object to the texture unit
    gl.uniform1i(uTextureLocation, number); // pass the texture unit to the shader
  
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

function drawCube(color, sampleTexture, unit, number) {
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
  
    gl.uniform3fv(uLightPositionLocation, lightPosition);
    gl.uniform3fv(uAmbientColorLocation, aColor);
    gl.uniform3fv(uDiffuseColorLocation, dColor);
    gl.uniform3fv(uSpecularColorLocation, sColor);

    gl.uniform3fv(ratioLocation, ratios);
    gl.uniform3fv(uEyePosLocation, eyePos);
    gl.uniform1f(uRefractLocation, refract);

    gl.activeTexture(gl.TEXTURE10); // set texture unit 0 to use
    gl.bindTexture(gl.TEXTURE_CUBE_MAP, cubeMapTexture); // bind the texture object to the texture unit
    gl.uniform1i(uCubeTextureLocation, 10); // pass the texture unit to the shader
    // for texture binding
    gl.activeTexture(unit); // set texture unit 0 to use
    gl.bindTexture(gl.TEXTURE_2D, sampleTexture); // bind the texture object to the texture unit
    gl.uniform1i(uTextureLocation, number); // pass the texture unit to the shader
  
    gl.drawElements(gl.TRIANGLES, cubeIndexBuf.numItems, gl.UNSIGNED_SHORT, 0);
}  

function initTextures(textureFile) {
    var tex = gl.createTexture();
    tex.image = new Image();
    tex.image.src = textureFile;
    tex.image.onload = function () {
      handleTextureLoaded(tex);
    };
    return tex;
}
  
function handleTextureLoaded(texture) {
    gl.bindTexture(gl.TEXTURE_2D, texture);
    // gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, 1); // use it to flip Y if needed
    gl.texImage2D(
      gl.TEXTURE_2D, // 2D texture
      0, // mipmap level
      gl.RGBA, // internal format
      gl.RGBA, // format
      gl.UNSIGNED_BYTE, // type of data
      texture.image // array or <img>
    );
    //MAY HAVE TO CHANGE
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(
      gl.TEXTURE_2D,
      gl.TEXTURE_MIN_FILTER,
      gl.LINEAR_MIPMAP_LINEAR
    );
  
    drawScene();
}

//ERROR HERE ---------------------------------------------------------------------------------------------------------------------------------------------------------
function initObject() {
    // XMLHttpRequest objects are used to interact with servers
    // It can be used to retrieve any type of data, not just XML.
    var request = new XMLHttpRequest();
    request.open("GET", teapot_json);
    // MIME: Multipurpose Internet Mail Extensions
    // It lets users exchange different kinds of data files
    request.overrideMimeType("application/json");
    request.onreadystatechange = function () {
      //request.readyState == 4 means operation is done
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
    ratios = [1,0,1];
    dColor = [0,0,0];
    pushMatrix(matrixStack, mMatrix);
    mMatrix = mat4.translate(mMatrix, [0, 0.75, -0.25]);
    mMatrix = mat4.scale(mMatrix, [0.07, 0.07, 0.07]);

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
  
    // gl.uniform4fv(uDiffuseTermLocation, color);
    gl.uniformMatrix4fv(uMMatrixLocation, false, mMatrix);
    gl.uniformMatrix4fv(uVMatrixLocation, false, vMatrix);
    gl.uniformMatrix4fv(uPMatrixLocation, false, pMatrix);

    gl.uniform3fv(uLightPositionLocation, lightPosition);
    gl.uniform3fv(uAmbientColorLocation, aColor);
    gl.uniform3fv(uDiffuseColorLocation, dColor);
    gl.uniform3fv(uSpecularColorLocation, sColor);

    gl.uniform3fv(ratioLocation, ratios);
    gl.uniform3fv(uEyePosLocation, eyePos);
    gl.uniform1f(uRefractLocation, refract);

    gl.activeTexture(gl.TEXTURE10); // set texture unit 0 to use
    gl.bindTexture(gl.TEXTURE_CUBE_MAP, cubeMapTexture); // bind the texture object to the texture unit
    gl.uniform1i(uCubeTextureLocation, 10); // pass the texture unit to the shader
    // for texture binding
    gl.activeTexture(gl.TEXTURE1); // set texture unit 0 to use
    gl.bindTexture(gl.TEXTURE_2D, null); // bind the texture object to the texture unit
    gl.uniform1i(uTextureLocation, 1); // pass the texture unit to the shader
  
    gl.drawElements(
      gl.TRIANGLES,
      objVertexIndexBuffer.numItems,
      gl.UNSIGNED_INT,
      0
    );

    mMatrix = popMatrix(matrixStack);
}

function drawSkybox(){

    //negx
    pushMatrix(matrixStack, mMatrix);
    color = [1.0, 1.0, 0.0, 1.0];
    mMatrix = mat4.translate(mMatrix, [-250, 0, 0]);
    // mMatrix = mat4.rotate(mMatrix, degToRad(180), [0, 1, 0]);
    mMatrix = mat4.rotate(mMatrix, degToRad(90), [1, 0, 0]);
    mMatrix = mat4.scale(mMatrix, [250, 250, 250]);
    drawCube(color, negxt, gl.TEXTURE0, 0);
    mMatrix = popMatrix(matrixStack);

    //posx
    pushMatrix(matrixStack, mMatrix);
    mMatrix = mat4.translate(mMatrix, [250, 0, 0]);
    mMatrix = mat4.rotate(mMatrix, degToRad(180), [0, 1, 0]);
    mMatrix = mat4.rotate(mMatrix, degToRad(90), [1, 0, 0]);
    mMatrix = mat4.scale(mMatrix, [250, 250, 250]);
    drawCube(color, posxt, gl.TEXTURE1, 1);
    mMatrix = popMatrix(matrixStack);

    //negy
    pushMatrix(matrixStack, mMatrix);
    mMatrix = mat4.translate(mMatrix, [0, -250, 0]);
    mMatrix = mat4.rotate(mMatrix, degToRad(180), [1, 0, 0]);
    mMatrix = mat4.scale(mMatrix, [250, 250, 250]);
    drawCube(color, negyt, gl.TEXTURE2, 2);
    mMatrix = popMatrix(matrixStack);

    //posy
    pushMatrix(matrixStack, mMatrix);
    mMatrix = mat4.translate(mMatrix, [0, 250, 0]);
    mMatrix = mat4.rotate(mMatrix, degToRad(90), [1, 0, 0]);
    mMatrix = mat4.scale(mMatrix, [250, 250, 250]);
    drawCube(color, posyt, gl.TEXTURE3, 3);
    mMatrix = popMatrix(matrixStack);
    
    //negz
    pushMatrix(matrixStack, mMatrix);
    mMatrix = mat4.translate(mMatrix, [0, 0, -250]);
    mMatrix = mat4.rotate(mMatrix, degToRad(180), [0, 0, 1]);
    mMatrix = mat4.scale(mMatrix, [250, 250, 250]);
    drawCube(color, negzt, gl.TEXTURE4, 4);
    mMatrix = popMatrix(matrixStack);

    //posz
    pushMatrix(matrixStack, mMatrix);
    mMatrix = mat4.translate(mMatrix, [0, 0, 250]);
    mMatrix = mat4.rotate(mMatrix, degToRad(180), [0, 1, 0]);
    mMatrix = mat4.rotate(mMatrix, degToRad(180), [0, 0, 1]);
    mMatrix = mat4.scale(mMatrix, [250, 250, 250]);
    drawCube(color, poszt, gl.TEXTURE5, 5);
    mMatrix = popMatrix(matrixStack);

}

function drawTable(){
    //top
    pushMatrix(matrixStack, mMatrix);
    color = [1.0, 1.0, 0.0, 1.0];
    mMatrix = mat4.scale(mMatrix, [2, 0.25, 1.8]);
    drawSphere(color, wood_texture, gl.TEXTURE0, 0);
    mMatrix = popMatrix(matrixStack);

    //legs
    pushMatrix(matrixStack, mMatrix);
    mMatrix = mat4.translate(mMatrix, [0, -1.5, 0]);
    mMatrix = mat4.scale(mMatrix, [0.2, 2.8, 0.2]);

        pushMatrix(matrixStack, mMatrix);
        mMatrix = mat4.translate(mMatrix, [7, 0, 0]);
            //1
            pushMatrix(matrixStack, mMatrix);
            mMatrix = mat4.translate(mMatrix, [0, 0, 4]);
            drawCube(color, wood_texture, gl.TEXTURE0, 0);
            mMatrix = popMatrix(matrixStack);
            //2
            pushMatrix(matrixStack, mMatrix);
            mMatrix = mat4.translate(mMatrix, [0, 0, -4]);
            drawCube(color, wood_texture, gl.TEXTURE0, 0);
            mMatrix = popMatrix(matrixStack);
        mMatrix = popMatrix(matrixStack);

        pushMatrix(matrixStack, mMatrix);
        mMatrix = mat4.translate(mMatrix, [-7, 0, 0]);
            //3
            pushMatrix(matrixStack, mMatrix);
            mMatrix = mat4.translate(mMatrix, [0, 0, 4]);
            drawCube(color, wood_texture, gl.TEXTURE0, 0);
            mMatrix = popMatrix(matrixStack);
            //4
            pushMatrix(matrixStack, mMatrix);
            mMatrix = mat4.translate(mMatrix, [0, 0, -4]);
            drawCube(color, wood_texture, gl.TEXTURE0, 0);
            mMatrix = popMatrix(matrixStack);
        mMatrix = popMatrix(matrixStack);

    mMatrix = popMatrix(matrixStack);
}

function drawGlobe(){
    ratios = [1,1,0];

    pushMatrix(matrixStack, mMatrix);
    color = [1.0, 1.0, 0.0, 1.0];
    mMatrix = mat4.translate(mMatrix, [0.2, 0.4, 1.4-0.2]);
    mMatrix = mat4.scale(mMatrix, [0.3, 0.3, 0.3]);
    drawSphere(color, earth_texture, gl.TEXTURE0, 0);
    mMatrix = popMatrix(matrixStack);
}

function drawMeshBox(){
    //Inner sphere
    ratios = [1,0,1];
    dColor = [0,0,0.5];

    pushMatrix(matrixStack, mMatrix);
    color = [1.0, 1.0, 0.0, 1.0];
    mMatrix = mat4.translate(mMatrix, [0.9, 0.5, 0.5-0.15]);
    mMatrix = mat4.scale(mMatrix, [0.2, 0.2, 0.2]);
    drawSphere(color, earth_texture, gl.TEXTURE0, 0);
    mMatrix = popMatrix(matrixStack);
    
    //Mesh box
    ratios = [1,1,0];
    dColor = [0,0,0];

    pushMatrix(matrixStack, mMatrix);
    color = [1.0, 1.0, 0.0, 1.0];
    mMatrix = mat4.translate(mMatrix, [0.9, 0.48, 0.5-0.15]);
    mMatrix = mat4.scale(mMatrix, [0.5, 0.5, 0.5]);
    drawCube(color, fence_texture, gl.TEXTURE0, 0);
    mMatrix = popMatrix(matrixStack);

}

function drawRefractor(){
  dcolor = [0,0,0];
  ratios = [0,0,1];
  refract = 1.0;

  pushMatrix(matrixStack, mMatrix);
  color = [1.0, 1.0, 0.0, 1.0];
  mMatrix = mat4.translate(mMatrix, [-0.65, 0.5, 1.2-0.15]);
  mMatrix = mat4.rotate(mMatrix, degToRad(-20), [0, 1, 0]);
  mMatrix = mat4.scale(mMatrix, [0.4, 1, 0.07]);
  drawCube(color, earth_texture, gl.TEXTURE0, 0);
  mMatrix = popMatrix(matrixStack);
}

function drawScene() {
  cameraAngle = 0.0;

  gl.viewport(0, 0, gl.viewportWidth, gl.viewportHeight);
  if (animation) {
    window.cancelAnimationFrame(animation);
  }

  animate = function () {
    gl.viewport(0, 0, gl.viewportWidth, gl.viewportHeight);
    gl.clearColor(0.8, 0.8, 0.8, 1.0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.DEPTH_TEST);

    //set up the model matrix
    mat4.identity(mMatrix);

    //calculate new eye position
    const cosTheta = Math.cos(degToRad(cameraAngle));
    const sinTheta = Math.sin(degToRad(cameraAngle));

    eyePos[0] = startEyePos[0] * cosTheta - startEyePos[2] * sinTheta;
    eyePos[2] = startEyePos[0] * sinTheta + startEyePos[2] * cosTheta;

    cameraAngle += 0.3;

    // set up the view matrix, multiply into the modelview matrix
    mat4.identity(vMatrix);
    vMatrix = mat4.lookAt(eyePos, [xCam, yCam, zCam], [0, 1, 0], vMatrix);

    //set up projection matrix
    mat4.identity(pMatrix);
    mat4.perspective(60, 1.0, 0.01, 1000, pMatrix);

    // global rotation, controlled by mouse
    mMatrix = mat4.rotate(mMatrix, degToRad(zAngle), [0, 1, 0]);
    mMatrix = mat4.rotate(mMatrix, degToRad(yAngle), [1, 0, 0]);

    dColor = [0,0,0];
    ratios = [0,1,0];
    refract = 0;
    
    drawSkybox();
    drawTable();
    drawGlobe();
    drawKettle();
    drawMeshBox();
    drawRefractor();

    animation = window.requestAnimationFrame(animate);
  };

  animate();
}

function webGLStart() {
    canvas = document.getElementById("view");
    document.addEventListener("mousedown", onMouseDown, false);
  
    initGL(canvas);
    shaderProgram = initShaders();

    //get locations of attributes declared in the vertex shader
    aPositionLocation = gl.getAttribLocation(shaderProgram, "aPosition");
    aNormalLocation = gl.getAttribLocation(shaderProgram, "aNormal"); 
    aTexCoordLocation = gl.getAttribLocation(shaderProgram, "aTexCoords");

    uMMatrixLocation = gl.getUniformLocation(shaderProgram, "uMMatrix");
    uPMatrixLocation = gl.getUniformLocation(shaderProgram, "uPMatrix");
    uVMatrixLocation = gl.getUniformLocation(shaderProgram, "uVMatrix");

    uLightPositionLocation = gl.getUniformLocation(shaderProgram, 'uLightPosition');
    uAmbientColorLocation = gl.getUniformLocation(shaderProgram, 'uAColor');
    uDiffuseColorLocation = gl.getUniformLocation(shaderProgram, 'uDColor');
    uSpecularColorLocation = gl.getUniformLocation(shaderProgram, 'uSColor');

    ratioLocation = gl.getUniformLocation(shaderProgram, 'uRatios');
    uEyePosLocation = gl.getUniformLocation(shaderProgram, "uEyePos");
    uRefractLocation = gl.getUniformLocation(shaderProgram, 'uRefract');

    //texture location in shader
    uTextureLocation = gl.getUniformLocation(shaderProgram, "imageTexture");
    uCubeTextureLocation = gl.getUniformLocation(shaderProgram, "cubeMap");

    //enable the attribute arrays
    gl.enableVertexAttribArray(aPositionLocation);
    gl.enableVertexAttribArray(aNormalLocation);
    gl.enableVertexAttribArray(aTexCoordLocation);

    //initialize buffers for the shapes
    initSphereBuffer();
    initCubeBuffer();
    initObject();
    
    //BELOW VARIABLES NEED TO BE INCLUDED AS GLOBAL ---------------------------------------------------------
    wood_texture = initTextures(texture_wood); 
    earth_texture = initTextures(texture_earth);
    fence_texture = initTextures(texture_fence);
    negxt = initTextures(field_negx);
    negyt = initTextures(field_negy);
    negzt = initTextures(field_negz);
    posxt = initTextures(field_posx);
    posyt = initTextures(field_posy);
    poszt = initTextures(field_posz);
    initCubeMap();

}