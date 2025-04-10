// Input handling
let isDragging = false;
let lastTouchX = 0;
let lastTouchY = 0;
let touchStartTime = 0;

function handlePointerDown(event) {
    event.preventDefault();
    isDragging = true;
    
    if (event.touches) {
        lastTouchX = event.touches[0].clientX;
        lastTouchY = event.touches[0].clientY;
        touchStartTime = Date.now();
    } else {
        lastTouchX = event.clientX;
        lastTouchY = event.clientY;
    }
}

function handlePointerMove(event) {
    if (!isDragging) return;
    event.preventDefault();
    
    let currentX, currentY;
    if (event.touches) {
        currentX = event.touches[0].clientX;
        currentY = event.touches[0].clientY;
    } else {
        currentX = event.clientX;
        currentY = event.clientY;
    }
    
    const deltaX = currentX - lastTouchX;
    const deltaY = currentY - lastTouchY;
    
    // Rotate camera based on movement
    camera.rotation.y += deltaX * 0.01;
    camera.rotation.x += deltaY * 0.01;
    
    lastTouchX = currentX;
    lastTouchY = currentY;
}

function handlePointerUp(event) {
    if (!isDragging) return;
    event.preventDefault();
    
    if (event.touches) {
        const touchDuration = Date.now() - touchStartTime;
        if (touchDuration < 200) { // Quick tap
            handleClick(event.touches[0].clientX, event.touches[0].clientY);
        }
    }
    
    isDragging = false;
}

function handleClick(x, y) {
    // Convert click coordinates to normalized device coordinates
    const mouse = new THREE.Vector2();
    mouse.x = (x / window.innerWidth) * 2 - 1;
    mouse.y = -(y / window.innerHeight) * 2 + 1;
    
    // Raycast from camera
    raycaster.setFromCamera(mouse, camera);
    const intersects = raycaster.intersectObjects(scene.children, true);
    
    if (intersects.length > 0) {
        const object = intersects[0].object;
        if (object.userData.isBreakable) {
            shatterObject(object);
        }
    }
}

// Add event listeners
window.addEventListener('mousedown', handlePointerDown);
window.addEventListener('mousemove', handlePointerMove);
window.addEventListener('mouseup', handlePointerUp);
window.addEventListener('touchstart', handlePointerDown);
window.addEventListener('touchmove', handlePointerMove);
window.addEventListener('touchend', handlePointerUp); 