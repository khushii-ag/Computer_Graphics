var gl;
var canvas;
var lightPosition = [0.0, 1, 3.0]; //CHANGE
var mode = 0;
var eyePos = [0.0, 0.0, 1.0];
var aPositionLocation;
var uLightPosition;
var uModePosition;

const VertexShaderCode = `#version 300 es
in vec2 aPosition;

void main(){
  gl_Position = vec4(aPosition, 0, 1.0);
}`;

const FragShaderCode = `#version 300 es
precision highp float;

uniform vec3 uLightPos;
uniform int uMode;
out vec4 fragColor;

struct Ray{
  vec3 origin;
  vec3 direction;
};

struct Sphere{
  vec3 center; 
  float radius; 
  float shine;
  vec3 color;
}; 

struct IntersectionResult{
    float least_t;
    int sphere_no;
};

float intersectionPoint(Ray dandi, Sphere gola){
  vec3 d = dandi.direction;
  vec3 o = dandi.origin;
  vec3 c = gola.center;
  float r = gola.radius;

  float coeffa = dot(d,d);
  float coeffb = 2.0*dot(d, o-c);
  float coeffc = dot(o-c, o-c) - r*r;

  float discrim = coeffb*coeffb - 4.0*coeffa*coeffc;
  if(discrim < 0.0){
    return 0.0;
  }
  else{
    float t1 = (-coeffb+sqrt(discrim))/(2.0*coeffa);
    float t2 = (-coeffb-sqrt(discrim))/(2.0*coeffa);
    return min(t1, t2);
  }
}

IntersectionResult findIntersection(Ray ray, Sphere golas[7], int numSpheres) {
    IntersectionResult result;
    result.sphere_no = -1;
    result.least_t = 1e6;
    
    for (int i = 0; i < numSpheres; i++) {
        float t = intersectionPoint(ray, golas[i]);
        if (t > 0.0 && t < result.least_t) {
            result.least_t = t;
            result.sphere_no = i;
        }
    }
    
    return result;
}

void main() {
  vec2 screenPos = gl_FragCoord.xy/vec2(500.0, 500.0); 
  vec3 rayDirection = normalize(vec3(screenPos * 2.0 - 1.0, -1.0)); 
  vec3 cameraPos = vec3(0.0, 0.0, 1.0); 
  vec3 pointcolor = vec3(0.0, 0.0, 0.0);

  //objects
  Sphere golas[7];
  golas[0] = Sphere(vec3(-0.15, -0.5, 0), 0.24, 7.0, vec3(0.008, 0.601, 0.002)); 
  golas[1] = Sphere(vec3(0.25, -0.4, -0.1), 0.24, 13.0, vec3(0.002, 0.503, 0.285));
  golas[2] = Sphere(vec3(0.4, 0, -0.05), 0.22, 18.0, vec3(0.0, 0.574, 0.574));
  golas[3] = Sphere(vec3(0.26, 0.4, -0.05-0.1), 0.26, 12.0, vec3(0.002, 0.351, 0.594));
  golas[4] = Sphere(vec3(-0.15, 0.5, -0.2-0.2), 0.3, 15.0, vec3(0.0, 0.254, 0.773));
  golas[5] = Sphere(vec3(-0.5, 0.25, -0.4-0.2), 0.3, 10.0, vec3(0.308, 0.152, 0.629));
  golas[6] = Sphere(vec3(-0.3, -0.1, -0.9-0.2), 0.38, 25.0, vec3(0.476, 0.133, 0.476));

  Ray from_camera; 
  from_camera.origin = cameraPos; 
  from_camera.direction = rayDirection;

  int reflection_count = 1;
  for(int count = 0; count <= reflection_count; count++){

    //primary intersection - normal color
    IntersectionResult result = findIntersection(from_camera, golas, 7);
    float least_t = result.least_t; int sphere_no = result.sphere_no;

    if(sphere_no!=-1){
      vec3 intersectPoint = from_camera.origin + least_t*from_camera.direction;
      vec3 light = normalize(intersectPoint - uLightPos);
      vec3 normal = normalize(intersectPoint - golas[sphere_no].center);
      vec3 reflected = normalize(reflect(light, normal));
      vec3 viewvector = normalize(from_camera.origin - intersectPoint); //check direction
      vec3 ambient = 0.25 * golas[sphere_no].color; 
      vec3 diffuse = max(dot(-normal, light), 0.0) * golas[sphere_no].color;
      vec3 specular = pow(max(dot(viewvector, reflected), 0.0), golas[sphere_no].shine) * vec3(1.0);

      if(uMode == 0){
          pointcolor = ambient + diffuse + specular;
          break;
      }
      else{
        //secondary intersection - shadow - JAGGY SHADOW
        Ray to_light; to_light.origin = intersectPoint; to_light.direction = -light;
        IntersectionResult shadow_result = findIntersection(to_light, golas, 7);
        int shadow_sphere_no = shadow_result.sphere_no;

        if(uMode == 1){
          if(count!=0){
              pointcolor = pointcolor + 0.5*(ambient + diffuse + specular);
          }
          else{
              pointcolor = pointcolor + ambient + diffuse + specular;
          }
          //tertiary intersection - reflection
          vec3 obj_reflect = normalize(reflect(from_camera.direction,normal));
          from_camera.origin = intersectPoint;
          from_camera.direction = obj_reflect;
        } 

        else if(uMode == 2){
            if(shadow_sphere_no != -1 && shadow_sphere_no != sphere_no){
                diffuse = diffuse*0.2;
                specular = specular*0.0;
            }
            pointcolor = ambient + diffuse + specular;
            break;
        }

        else if(uMode == 3){
            if(shadow_sphere_no != -1 && shadow_sphere_no != sphere_no){
                diffuse = diffuse*0.2;
                specular = specular*0.0;
            }
            if(count!=0){
              pointcolor = pointcolor + 0.5*(ambient + diffuse + specular);
            }
            else{
                pointcolor = pointcolor + ambient + diffuse + specular;
            }
            //tertiary intersection - reflection
            vec3 obj_reflect = normalize(reflect(from_camera.direction,normal));
            from_camera.origin = intersectPoint;
            from_camera.direction = obj_reflect;
        }
      }
    }
  }
  fragColor = vec4(pointcolor, 1.0);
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

function initSquareBuffer() {
    // buffer for point locations
    const sqVertices = new Float32Array([
        1, 1, -1, 1, -1, -1, 1, -1,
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

function drawSquare(){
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
    gl.drawElements(gl.TRIANGLES, sqVertexIndexBuffer.numItems, gl.UNSIGNED_SHORT, 0);
}
  

function drawScene() {
    gl.viewport(0, 0, gl.viewportWidth, gl.viewportHeight);
    gl.clearColor(0.0, 0.0, 0.0, 1.0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
  
    drawSquare();

    gl.uniform3fv(uLightPosition, lightPosition);
    gl.uniform1i(uModePosition, mode);
}
  
function setMode(mode_no){
    mode = mode_no;
    drawScene();
    drawScene();
}
  
// This is the entry point from the html
function webGLStart() {
    var canvas = document.getElementById("canvasid");
    
    const lightSlider = document.getElementById("lightPositionSlider");
  
    lightSlider.addEventListener("input", ({ target: { value } }) => {
      lightPosition = [parseFloat(value), 1, 3.0];
      drawScene();
      drawScene();
    });
  
    initGL(canvas);
    
    ShaderProgram = initShaders(VertexShaderCode, FragShaderCode);

    aPositionLocation = gl.getAttribLocation(shaderProgram, "aPosition");
    uLightPosition = gl.getUniformLocation(shaderProgram, "uLightPos");
    uModePosition = gl.getUniformLocation(shaderProgram, "uMode");
    gl.enableVertexAttribArray(aPositionLocation);
    initSquareBuffer();
  
    drawScene();
    drawScene();
}
  
  