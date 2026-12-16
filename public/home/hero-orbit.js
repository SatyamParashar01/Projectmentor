(() => {
  const root = document.getElementById("root");
  if (!root) return;

  const THREE = window.THREE;
  const motionPreference = window.matchMedia("(prefers-reduced-motion: reduce)");
  let activeOrbit = null;
  let updateQueued = false;

  const readProjects = () =>
    Array.from(root.querySelectorAll("[data-orbit-project]")).map((item) => ({
      image: item.dataset.image || "",
      title: item.dataset.title || "Student project",
      category: item.dataset.category || "",
      level: item.dataset.level || "",
    }));

  const createProjectCard = (project, index) => {
    const card = document.createElement("article");
    card.className = "kx-orbit-card";
    card.style.setProperty("--orbit-delay", `${-14 * index}s`);
    card.setAttribute("aria-label", project.title);

    if (project.image) {
      const image = document.createElement("img");
      image.className = "kx-orbit-card__image";
      image.src = project.image;
      image.alt = "";
      image.loading = "lazy";
      image.addEventListener("error", () => image.remove(), { once: true });
      card.append(image);
    }

    const shade = document.createElement("span");
    shade.className = "kx-orbit-card__shade";
    shade.setAttribute("aria-hidden", "true");
    card.append(shade);

    const badge = document.createElement("span");
    badge.className = "kx-orbit-card__badge";
    badge.textContent = [project.category, project.level].filter(Boolean).join(" · ") || "Project";
    card.append(badge);

    const title = document.createElement("span");
    title.className = "kx-orbit-card__title";
    title.textContent = project.title;
    card.append(title);
    return card;
  };

  const createOrbit = (container, projects, signature) => {
    const cards = document.createElement("div");
    cards.className = "kx-orbit-cards";
    const sceneState = {
      container,
      cards,
      signature: null,
      renderer: null,
      scene: null,
      camera: null,
      ring: null,
      frameId: 0,
      elapsed: 0,
      lastFrame: 0,
      paused: false,
      resizeObserver: null,
    };

    const renderProjects = (nextProjects, nextSignature) => {
      if (sceneState.signature === nextSignature) return;
      sceneState.signature = nextSignature;
      cards.replaceChildren(...nextProjects.slice(0, 3).map(createProjectCard));
      container.classList.toggle("has-project-cards", nextProjects.length > 0);
    };

    renderProjects(projects, signature);

    if (THREE) {
      try {
        const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true });
        renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
        renderer.setClearColor(0x000000, 0);
        const scene = new THREE.Scene();
        const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 100);
        camera.position.z = 8;

        const ring = new THREE.Mesh(
          new THREE.TorusGeometry(2.75, 0.012, 8, 160),
          new THREE.MeshBasicMaterial({
            color: 0x7affd3,
            transparent: true,
            opacity: 0.38,
          }),
        );
        ring.rotation.x = -0.22;
        ring.rotation.y = 0.18;
        scene.add(ring);

        const resize = () => {
          const width = Math.max(container.clientWidth, 1);
          const height = Math.max(container.clientHeight, 1);
          renderer.setSize(width, height, false);
          camera.aspect = width / height;
          camera.updateProjectionMatrix();
          const orbitCenterX = parseFloat(getComputedStyle(container).getPropertyValue("--orbit-center-x")) / 100 || 0.72;
          const orbitCenterY = parseFloat(getComputedStyle(container).getPropertyValue("--orbit-center-y")) / 100 || 0.5;
          const viewHeight = 2 * camera.position.z * Math.tan((camera.fov * Math.PI) / 360);
          ring.position.set(
            (orbitCenterX - 0.5) * width * viewHeight / height,
            (0.5 - orbitCenterY) * viewHeight,
            0,
          );
        };

        sceneState.renderer = renderer;
        sceneState.scene = scene;
        sceneState.camera = camera;
        sceneState.ring = ring;
        sceneState.resizeObserver = new ResizeObserver(resize);
        sceneState.resizeObserver.observe(container);
        resize();
        container.replaceChildren(renderer.domElement, cards);
        container.classList.add("is-three-ready");
      } catch (error) {
        console.error("Unable to initialize the hero orbit renderer.", error);
        container.replaceChildren(cards);
      }
    } else {
      console.error("Three.js is unavailable; using the CSS hero orbit fallback.");
      container.replaceChildren(cards);
    }

    const draw = () => {
      if (!sceneState.renderer) return;
      sceneState.ring.rotation.z = sceneState.elapsed * 0.035;
      sceneState.renderer.render(sceneState.scene, sceneState.camera);
    };

    const animate = (now) => {
      if (!sceneState.renderer) return;
      if (sceneState.lastFrame) {
        sceneState.elapsed += Math.min((now - sceneState.lastFrame) / 1000, 0.05);
      }
      sceneState.lastFrame = now;
      draw();
      sceneState.frameId = window.requestAnimationFrame(animate);
    };

    const updateMotion = () => {
      window.cancelAnimationFrame(sceneState.frameId);
      if (!sceneState.renderer) return;
      sceneState.lastFrame = 0;
      if (motionPreference.matches || document.hidden || sceneState.paused) {
        draw();
        return;
      }
      sceneState.frameId = window.requestAnimationFrame(animate);
    };

    const setPaused = (paused) => {
      sceneState.paused = paused;
      cards.classList.toggle("is-paused", paused);
      if (!sceneState.renderer) return;
      if (paused) {
        window.cancelAnimationFrame(sceneState.frameId);
        sceneState.frameId = 0;
        sceneState.lastFrame = 0;
        draw();
      } else {
        updateMotion();
      }
    };

    cards.addEventListener("pointerenter", () => setPaused(true));
    cards.addEventListener("pointerleave", () => setPaused(false));
    document.addEventListener("visibilitychange", updateMotion);
    motionPreference.addEventListener("change", updateMotion);
    updateMotion();

    return {
      container,
      updateProjects: renderProjects,
      dispose() {
        window.cancelAnimationFrame(sceneState.frameId);
        sceneState.resizeObserver?.disconnect();
        document.removeEventListener("visibilitychange", updateMotion);
        motionPreference.removeEventListener("change", updateMotion);
        sceneState.renderer?.dispose();
      },
    };
  };

  const syncHero = () => {
    updateQueued = false;
    const container = root.querySelector(".kx-photos");
    const projects = readProjects();
    const signature = JSON.stringify(projects);

    if (activeOrbit?.container === container) {
      activeOrbit.updateProjects(projects, signature);
      return;
    }

    activeOrbit?.dispose();
    activeOrbit = container ? createOrbit(container, projects, signature) : null;
  };

  const observer = new MutationObserver(() => {
    if (updateQueued) return;
    updateQueued = true;
    window.requestAnimationFrame(syncHero);
  });

  observer.observe(root, { childList: true, subtree: true });
  syncHero();
})();
