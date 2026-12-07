import * as THREE from "three";
import {FBXLoader} from "three/addons/loaders/FBXLoader.js";

const viewer = document.querySelector("#viewer");
const status = document.querySelector("#status");
const speed = document.querySelector("#speed");
const speedValue = document.querySelector("#speed-value");
const musicButton = document.querySelector("#music");
const volume = document.querySelector("#volume");
const pitchSync = document.querySelector("#pitch-sync");
const theme = document.querySelector("#theme");

function updateAudioSpeed() {
    const rotationSpeed = Number(speed.value);
    const pitchChanges = pitchSync.checked;
    theme.playbackRate = pitchChanges ? Math.max(Math.abs(rotationSpeed), 0.1) : 1;
    theme.preservesPitch = !pitchChanges;
    theme.webkitPreservesPitch = !pitchChanges;
}

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(35, 1, 0.1, 1000);
camera.position.set(0, 0.75, 5);

const renderer = new THREE.WebGLRenderer({antialias: true, alpha: true});
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.outputColorSpace = THREE.SRGBColorSpace;
viewer.append(renderer.domElement);

scene.add(new THREE.HemisphereLight(0xffffff, 0x202530, 2.2));
const keyLight = new THREE.DirectionalLight(0xffffff, 3);
keyLight.position.set(3, 5, 4);
scene.add(keyLight);

const cat = new THREE.Group();
scene.add(cat);

const modelUrl = "/assets/MaxwellTheCat/source/%5Betkjdoiqwhuiorhvuier.fbx";
const textureUrl = "/assets/MaxwellTheCat/textures/dingus_nowhiskers.jpg";

function wait(milliseconds) {
    return new Promise((resolve) => setTimeout(resolve, milliseconds));
}

async function loadWithRetries(loader, url, assetName) {
    const maxAttempts = 3;
    for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
        try {
            const retryQuery = attempt === 1 ? "" : `?retry=${attempt}`;
            return await loader.loadAsync(`${url}${retryQuery}`);
        } catch (error) {
            if (attempt === maxAttempts) {
                throw new Error(`Could not load ${assetName}.`, {cause: error});
            }
            status.textContent = `Loading ${assetName} (retry ${attempt}/${maxAttempts - 1})...`;
            await wait(300 * attempt);
        }
    }
    throw new Error(`Could not load ${assetName}.`);
}

function resize() {
    const {width, height} = viewer.getBoundingClientRect();
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    renderer.setSize(width, height, false);
}

window.addEventListener("resize", resize);
resize();

async function loadCat() {
    status.textContent = "Loading cat model...";
    const [texture, model] = await Promise.all([
        loadWithRetries(new THREE.TextureLoader(), textureUrl, "cat texture"),
        loadWithRetries(new FBXLoader(), modelUrl, "3D model"),
    ]);
    texture.colorSpace = THREE.SRGBColorSpace;

    model.traverse((part) => {
        if (!part.isMesh) return;
        part.castShadow = true;
        part.receiveShadow = true;
        part.material = new THREE.MeshStandardMaterial({
            map: texture,
            roughness: 0.9,
        });
    });

    const bounds = new THREE.Box3().setFromObject(model);
    const size = bounds.getSize(new THREE.Vector3());
    const center = bounds.getCenter(new THREE.Vector3());
    const largestDimension = Math.max(size.x, size.y, size.z);
    model.scale.setScalar(3 / largestDimension);
    model.position.set(
        -center.x * model.scale.x,
        -center.y * model.scale.y,
        -center.z * model.scale.z,
    );
    cat.add(model);
    status.textContent = "Maxwell is ready.";
}

loadCat().catch((error) => {
    status.textContent = `${error.message} Refresh to try again.`;
});

speed.addEventListener("input", () => {
    speedValue.value = `${Number(speed.value).toFixed(1)}x`;
    updateAudioSpeed();
});

pitchSync.addEventListener("change", () => {
    updateAudioSpeed();
});

musicButton.addEventListener("click", async () => {
    if (theme.paused) {
        try {
            await theme.play();
            musicButton.textContent = "Stop theme";
        } catch {
            status.textContent = "The theme could not be played.";
        }
    } else {
        theme.pause();
        theme.load();
        musicButton.textContent = "Play theme";
    }
});

volume.addEventListener("input", () => {
    theme.volume = Number(volume.value);
});
theme.volume = Number(volume.value);


const clock = new THREE.Clock();
function animate() {
    requestAnimationFrame(animate);
    cat.rotation.y += clock.getDelta() * (Number(speed.value) * 2);
    renderer.render(scene, camera);
}
animate();
