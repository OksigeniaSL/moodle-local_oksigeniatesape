/**
 * Kapo, the creature, in 3D under the hummingbird of «Sin parar» (app/fly/game.js): the GLB of the creature from the
 * art packs with its clip «trote», drawn by three.js (loaded by the place engine, T.model.load) on its own small canvas
 * over the grass. trote plays at timeScale 140 / (1.0971 × px a metre), which at 90 px tall is 1.0; it looks right in
 * profile (π/2 − 0.35); smell is its smell of always, and happy its cheer. If WebGL or the model fails, the game draws
 * its grey shape. arranca(canvas, glb, three) to start; pon({fase, oliendo, tinte, alegre}) each frame; listo() when it is
 * drawn; suelta() when the game closes.
 *
 * @copyright  2026 Oksigenia SL <dev@oksigenia.cc>
 * @license    https://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */
window.TesapeFlyKapo = (function() {
  'use strict';
  var T = null, ok = false, renderer = null, scene = null, camera = null, mixer = null, model = null;
  var acts = {}, actual = null, luz = null, hemi = null, reloj = 0, ultimo = 0;
  // The canvas covers the grass under the bird: 300 × 240 px of the scene, from (120, 540).
  var CW = 300, CH = 240, ALTO = 90;
  function arranca(canvas, glb, three) {
    if (!glb || !three) {
      return;
    }
    three().then(function(THREE) {
      T = THREE;
      if (T && T.GLTFLoader) {
        monta(canvas, glb);
      }
    }).catch(function() { /* the grey shape stays */ });
  }
  function monta(canvas, glb) {
    try {
      renderer = new T.WebGLRenderer({canvas: canvas, alpha: true, antialias: true});
    } catch (e) {
      return;
    }
    renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
    renderer.setSize(CW, CH, false);
    scene = new T.Scene();
    hemi = new T.HemisphereLight(0xffffff, 0x8a7a60, 1.6);
    scene.add(hemi);
    luz = new T.DirectionalLight(0xffffff, 1.6);
    luz.position.set(1, 2, 2);
    scene.add(luz);
    var loader = new T.GLTFLoader();
    if (T.MeshoptDecoder) {
      loader.setMeshoptDecoder(T.MeshoptDecoder);
    }
    loader.load(glb, function(gltf) {
      model = gltf.scene;
      var box = new T.Box3().setFromObject(model);
      var h = box.max.y - box.min.y;
      // An orthographic camera whose height makes Kapo ALTO px tall on the canvas, feet at 70 % of its height.
      var alto = h * CH / ALTO, ancho = alto * CW / CH;
      camera = new T.OrthographicCamera(-ancho / 2, ancho / 2, alto * 0.7, -alto * 0.3, -50, 50);
      camera.position.set(0, box.min.y, 10);
      camera.lookAt(0, box.min.y, 0);
      model.rotation.y = Math.PI / 2 - 0.35;
      scene.add(model);
      mixer = new T.AnimationMixer(model);
      gltf.animations.forEach(function(c) {
        acts[c.name] = mixer.clipAction(c);
      });
      if (acts.smell) {
        acts.smell.setLoop(T.LoopOnce, 1);
        acts.smell.clampWhenFinished = true;
      }
      juega('trote');
      ok = true;
    }, undefined, function() { /* the grey shape stays */ });
  }
  function juega(nombre) {
    var a = acts[nombre] || acts.idle;
    if (!a || actual === a) {
      return;
    }
    a.reset();
    a.timeScale = nombre === 'trote' ? 1.0 : 1;
    a.play();
    if (actual) {
      actual.crossFadeTo(a, 0.25, false);
    }
    actual = a;
  }
  return {
    arranca: arranca,
    suelta: function() {
      ok = false;
      if (renderer) {
        renderer.dispose();
        renderer = null;
      }
    },
    listo: function() {
      return ok;
    },
    // fase: 'dia', 'noche', 'quieto' (waiting for the first touch); oliendo: it smells now; tinte: the scene's tint.
    pon: function(o) {
      if (!ok) {
        return;
      }
      var now = performance.now() / 1000, dt = ultimo ? Math.min(0.1, now - ultimo) : 0;
      ultimo = now;
      if (o.alegre && (acts.happy || acts.celebrate)) {
        juega(acts.happy ? 'happy' : 'celebrate');
      } else if (o.oliendo && acts.smell) {
        juega('smell');
      } else if (o.fase === 'dia') {
        juega('trote');
      } else {
        juega('idle');
      }
      var c = new T.Color(o.tinte || 0xffffff);
      hemi.color.copy(c);
      luz.color.copy(c);
      mixer.update(dt);
      renderer.render(scene, camera);
    }
  };
})();
