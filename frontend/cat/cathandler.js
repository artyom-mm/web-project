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
const skinSelector = document.querySelector("#skin");

const skins = {
    maxwell: {
        model: "/assets/MaxwellTheCat/source/%5Betkjdoiqwhuiorhvuier.fbx",
        texture: "/assets/MaxwellTheCat/textures/dingus_nowhiskers.jpg",
        theme: "/assets/MaxwellTheCat/sounds/maxwelltheme.mp3",
        name: "Maxwell",
    },
    oiia: {
        model: "/assets/oiiacat/source/OiiaioooooiaiFin.fbx",
        texture: "/assets/oiiacat/textures/Muchkin2_BaseColor.png",
        theme: "/assets/oiiacat/sounds/maxwelltheme.mp3",
        name: "Oiia cat",
    },
};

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
let currentTexture;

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

async function loadCat(skinKey) {
    const skin = skins[skinKey];
    status.textContent = `Loading ${skin.name}...`;
    skinSelector.disabled = true;
    const fbxManager = new THREE.LoadingManager();
    fbxManager.setURLModifier((url) =>
        url.toLowerCase().startsWith("file:") ? skin.texture : url
    );
    const [texture, model] = await Promise.all([
        loadWithRetries(new THREE.TextureLoader(), skin.texture, `${skin.name} texture`),
        loadWithRetries(new FBXLoader(fbxManager), skin.model, `${skin.name} model`),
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
    cat.traverse((part) => {
        if (!part.isMesh) return;
        part.geometry.dispose();
        const materials = Array.isArray(part.material) ? part.material : [part.material];
        materials.forEach((material) => material.dispose());
    });
    cat.clear();
    currentTexture?.dispose();
    currentTexture = texture;
    cat.add(model);
    theme.pause();
    theme.src = skin.theme;
    theme.load();
    updateAudioSpeed();
    musicButton.textContent = "Play theme";
    status.textContent = `${skin.name} is ready.`;
    skinSelector.disabled = false;
}

async function selectSkin() {
    try {
        await loadCat(skinSelector.value);
    } catch (error) {
        status.textContent = `${error.message} Choose a skin or refresh to try again.`;
        skinSelector.disabled = false;
    }
}

skinSelector.addEventListener("change", selectSkin);
selectSkin();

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
