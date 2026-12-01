// ─── INITIALISATION FIREBASE (AUDIO-8FF24) ──────────────────────────────────
const firebaseConfig = {
  apiKey: "AIzaSyCrwPKIYzh6UYcsVOcsGo1AKy8q4MD2rMY",
  authDomain: "audio-8ff24.firebaseapp.com",
  databaseURL: "https://audio-8ff24-default-rtdb.europe-west1.firebasedatabase.app",
  projectId: "audio-8ff24",
  storageBucket: "audio-8ff24.firebasestorage.app",
  messagingSenderId: "909133718533",
  appId: "1:909133718533:web:bfade7746046102aece86c"
};

if (typeof firebase !== 'undefined' && !firebase.apps.length) {
  firebase.initializeApp(firebaseConfig);
}
const db = (typeof firebase !== 'undefined') ? firebase.database() : null;
const subject_id = "sub_" + Date.now() + "_" + Math.random().toString(36).substring(2, 7);

// ─── DÉTECTION MOBILE ROBUSTE ──────────────────────────────────────────────
function isComputer() {
  const ua = navigator.userAgent.toLowerCase();
  const isMobileUA = /mobile|android|iphone|ipod|blackberry|iemobile|opera mini/.test(ua);
  const minDim = Math.min(window.screen.width, window.screen.height);
  const maxDim = Math.max(window.screen.width, window.screen.height);
  const isMobileDimensions = (minDim < 600 || maxDim < 950);
  const isIPad = (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1 && minDim < 850);
  return !(isMobileUA || isMobileDimensions || isIPad);
}

if (!isComputer()) {
  document.body.innerHTML = `
    <div style="display:flex;flex-direction:column;align-items:center;justify-content:center;min-height:100vh;padding:24px;text-align:center;font-family:sans-serif;color:#0f172a;background:#fff;">
      <div style="max-width:480px;background:#f8fafc;border:1px solid #cbd5e1;padding:30px 20px;border-radius:16px;">
        <div style="font-size:3rem;margin-bottom:12px;">💻</div>
        <h2>Appareil non compatible</h2>
        <p>Pour passer cette expérience, il vous faut impérativement être sur un ordinateur (clavier et souris).</p>
        <p>Merci de renouveler l'expérience depuis un ordinateur.</p>
        <button onclick="window.location.href='https://www.univ-tlse2.fr/'" style="padding:12px 24px;font-weight:600;color:#fff;background:#2563eb;border:none;border-radius:8px;cursor:pointer;">Quitter</button>
      </div>
    </div>
  `;
} else {

  const jsPsych = initJsPsych({
    use_webaudio: false
  });

  const timeline = [];

  // Indicateur bot global
  let botFlag = false;

  // Mémorisation de la hauteur choisie (ou previewée) pour l'aperçu de pulsation
  let lastChosenPitchIsHigh = true;

  // Stockage des résumés d'essais (entraînement et essais expérimentaux)
  window._lastTrainingSummary = null;
  window._lastTrialSummary = null;

  // Fenêtre temporelle valide pour associer une touche à un rebond cible (ms)
  const RT_MIN_MS = 120;
  const RT_MAX_MS = 1600;

  // Durée d'affichage du léger bandeau périphérique à l'appui clavier (ms)
  const KEY_FEEDBACK_DURATION_MS = 140;

  // ─── PLAN FACTORIEL DES CONDITIONS DE STIMULUS INATTENDU ────────────────────
  // Stimulus inattendu : toujours un rond ('circle') noir ('black'), croisement :
  //    - vitesse : 'slow' (-80 px/s) vs 'fast' (-200 px/s)
  //    - pulsation visuelle + auditive : 2 Hz ('slow') vs 4 Hz ('fast')
  //    - fréquence sonore : 330 Hz vs 660 Hz
  // Plus la condition "pure" ('pure_none') sans stimulus inattendu.
  const BASE_RADIUS        = 20;
  const PULSE_AMPLITUDE    = 0.10;
  const SPEED_VALUES_PX    = { slow: -80, fast: -200 };
  const PULSE_FREQS_HZ     = [2, 4];
  const AUDIO_FREQS_HZ     = [330, 660];
  const US_VISUAL_START_MS = 10000;

  function buildConditionPool() {
    const pool = [
      {
        id: 'pure_none',
        hasUnexpected: false,
        shape: null,
        color: null,
        sizeMode: 'none',
        usSpeedCond: null,
        usSpeedPx: 0,
        pulseHz: null,
        pulseCond: null,
        audioHz: null
      }
    ];

    const speedConds = ['slow', 'fast'];

    for (const usSpeedCond of speedConds) {
      for (const pulseHz of PULSE_FREQS_HZ) {
        const pulseCond = pulseHz === 2 ? 'slow' : 'fast';
        for (const audioHz of AUDIO_FREQS_HZ) {
          pool.push({
            id: `us_${usSpeedCond}_pulse${pulseCond}(${pulseHz}hz)_freq${audioHz}hz_circle_black`,
            hasUnexpected: true,
            shape: 'circle',
            color: 'black',
            sizeMode: 'pulsing',
            usSpeedCond: usSpeedCond,
            usSpeedPx: SPEED_VALUES_PX[usSpeedCond],
            pulseHz: pulseHz,
            pulseCond: pulseCond,
            audioHz: audioHz
          });
        }
      }
    }

    return pool;
  }

  const allConditions = buildConditionPool();
  const selectedCond = jsPsych.randomization.sampleWithoutReplacement(allConditions, 1)[0];

  const hasUnexpected      = selectedCond.hasUnexpected;
  const unexpectedShape    = selectedCond.shape;
  const unexpectedColor    = selectedCond.color || 'black';
  const unexpectedSizeMode = selectedCond.sizeMode;
  const usSpeedCond        = selectedCond.usSpeedCond;
  const unexpectedSpeed    = selectedCond.usSpeedPx;
  const pulseHz            = selectedCond.pulseHz;
  const pulseCond          = selectedCond.pulseCond;
  const usAudioHz          = selectedCond.audioHz;

  jsPsych.data.addProperties({
    subject_id: subject_id,
    condition_id: selectedCond.id,
    has_unexpected: hasUnexpected,
    us_shape: unexpectedShape,
    us_color: selectedCond.color,
    us_size_mode: unexpectedSizeMode,
    us_speed_cond: usSpeedCond,
    unexpected_speed_px: unexpectedSpeed,
    us_pulse_hz: pulseHz,
    us_pulse_cond: pulseCond,
    us_audio_hz: usAudioHz,
    us_visual_start_ms: US_VISUAL_START_MS,
    response_mode: "per_rebound_key_rt"
  });

  // ─── MOTEUR AUDIO ───────────────────────────────────────────────────────────
  let audioCtx = null;
  function getAudioCtx() {
    if (!audioCtx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) audioCtx = new AC();
    }
    if (audioCtx && audioCtx.state === 'suspended') audioCtx.resume();
    return audioCtx;
  }
  document.addEventListener('click', () => { getAudioCtx(); });

  function playPitch(isHigh) {
    try {
      const ctx = getAudioCtx();
      if (!ctx) return;
      const now = ctx.currentTime;
      const fadein = 0.002;
      const fadeout = 0.5;
      const delay = 0.01;

      for (let i = 1; i <= 4; i++) {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = "sine";
        osc.frequency.setValueAtTime((isHigh ? 660 : 330) * i, now);

        const gainValue = 0.5 / Math.pow(3, i - 1);

        gain.gain.setValueAtTime(0, now);
        gain.gain.setValueAtTime(0, now + delay);
        gain.gain.linearRampToValueAtTime(gainValue, now + delay + fadein);
        gain.gain.exponentialRampToValueAtTime(0.000001, now + delay + fadein + fadeout);

        osc.connect(gain).connect(ctx.destination);
        osc.start(now);
        osc.stop(now + delay + fadein + fadeout + 0.01);
      }
    } catch (e) { /* audio unavailable: continue silently */ }
  }

  let pulsePreviewTimers = [];
  function clearPulsePreviewTimers() {
    pulsePreviewTimers.forEach(id => clearTimeout(id));
    pulsePreviewTimers = [];
  }

  function playPulsePreview(hz, isHigh) {
    clearPulsePreviewTimers();
    const intervalMs = Math.round(1000 / hz);
    const repetitions = 4;
    for (let k = 0; k < repetitions; k++) {
      const tId = setTimeout(() => {
        playPitch(isHigh);
      }, k * intervalMs);
      pulsePreviewTimers.push(tId);
    }
  }

  function handleRebound(shape, onRebound, wall) {
    const currentPitch = shape.pitch;
    playPitch(currentPitch === 'high');
    if (onRebound) onRebound(shape, currentPitch, wall);
    shape.pitch = Math.random() < 0.5 ? 'high' : 'low';
  }

  // ─── 0. NOTICE DE CONSENTEMENT COMPLÈTE ────────────────────────────────────
  timeline.push({
    type: jsPsychHtmlButtonResponse,
    stimulus: `
      <div style="max-width:780px;margin:20px auto;text-align:left;line-height:1.55;font-size:0.88rem;background:#f8fafc;padding:24px;border-radius:12px;border:1px solid #cbd5e1;max-height:70vh;overflow-y:auto;color:#1e293b;">
        <h2 style="text-align:center;font-size:1.25rem;margin-top:0;color:#0f172a;">Notice d'information et consentement libre et éclairé</h2>
        
        <p>Avant d’accepter de participer à ce projet de recherche, veuillez prendre le temps de lire et de comprendre les renseignements qui suivent. Ce document vous explique le but de ce projet de recherche, ses procédures, avantages, risques et inconvénients. Nous vous rappelons que vous pouvez interrompre votre participation à l'étude à tout moment sans avoir à vous justifier. Un refus de participer n'aura aucune conséquence sur votre relation avec l'équipe de recherche qui la propose.</p>
        
        <p style="background:rgba(46,204,113,0.15);padding:8px 12px;border-radius:6px;border-left:4px solid #2ecc71;">
          <strong>Avis éthique :</strong> Cette étude a reçu un avis favorable du Comité d’Éthique de la Recherche de Toulouse (avis n° 2026_1242, en date du 18/02/2026).
        </p>

        <p><strong>Chercheur titulaire responsable scientifique du projet :</strong><br>
        Pr Céline Lemercier, Laboratoire CLLE & CNRS, Université Jean Jaurès, 5 allée Antonio Machado 31058 Toulouse cedex 9, <a href="mailto:celine.lemercier@univ-tlse2.fr" style="color:#2563eb;">celine.lemercier@univ-tlse2.fr</a><br>
        <strong>Lieu de recherche :</strong> Université Toulouse Jean Jaurès, laboratoire CLLE.</p>

        <p><strong>But du projet de recherche :</strong> Ce projet vise à étudier quels sont les paramètres du stimulus qui permettent d’améliorer sa perception.</p>

        <p><strong>Ce que l’on attend de vous (méthodologie) :</strong><br>
        Si vous acceptez de participer à cette étude, vous êtes invité·e à répondre à quelques questions puis à signaler en temps réel par appui sur une touche chaque rebond d'un groupe précis de formes contre les bords de l’écran. Vous aurez 5 essais de 30 secondes pendant lesquels des formes se déplaceront sur l’écran en rebondissant contre les bords. L’expérience dure en tout 15 minutes (en incluant la lecture du présent consentement et le débriefing).</p>

        <p><strong>Vos droits de vous retirer de la recherche en tout temps :</strong><br>
1. Votre contribution à cette recherche est volontaire ;<br>
2. Vous pouvez cesser votre participation à tout moment, et cela n’aura aucune conséquence. Cependant, lorsque votre participation sera terminée, il ne sera plus possible de la retirer. En effet, la stricte confidentialité de cette étude rend impossible la rectification ou la suppression des informations vous concernant, vu que nous ne pourrons pas identifier votre réponse parmi les réponses reçues.</p>

        <p><strong>Vos droits à la confidentialité et au respect de la vie privée :</strong><br>
        Cette étude est strictement anonyme, c'est-à-dire que les données collectées ne permettront pas de vous identifier, même indirectement, de quelque manière que ce soit.<br>
1. Les données obtenues seront traitées avec la plus entière confidentialité.<br>
2. Aucun renseignement ne sera dévoilé qui puisse révéler votre identité.</p>

        <p><strong>Bénéfices :</strong><br>
- <em>Bénéfices en termes d’avancées scientifiques :</em> L’étude va permettre d’apporter un éclairage sur les paramètres du stimulus déterminants dans le taux de capture attentionnelle.<br>
- <em>Bénéfices pour la société :</em> La détermination des paramètres du stimulus impactant le taux de capture attentionnelle a d’importants bénéfices possibles dans tous les domaines complexes où l’attention est sollicitée et des événements complexes sont susceptibles de se produire. C’est le cas dans l’aviation, dans la conduite automobile par exemple.<br>
- <em>Bénéfices pour le participant :</em> La satisfaction profonde de participer à l’avancée de la science.</p>

        <p><strong>Risques possibles :</strong><br>
        À notre connaissance, cette recherche n’implique aucun risque ou inconfort autre que ceux de la vie quotidienne.</p>

        <p><strong>Diffusion :</strong><br>
        Cette recherche sera diffusée dans des colloques et elle sera publiée dans des actes de colloque et des articles de revue académique. Vous pourrez prendre connaissance des résultats généraux de la présente étude en contactant le responsable scientifique de l’étude Pr Céline Lemercier.</p>

        <p><strong>Vos droits de poser des questions en tout temps :</strong><br>
        Si vous avez des questions relatives à la protection de vos données, merci de contacter le DPO de l’établissement (<a href="mailto:dr14-rgpd@cnrs.fr" style="color:#2563eb;">dr14-rgpd@cnrs.fr</a>).<br>
        Si vous avez des questions relatives à l’éthique du projet, vous pouvez contacter le Comité d’Éthique de la Recherche de Toulouse (<a href="mailto:bureau-cer@univ-toulouse.fr" style="color:#2563eb;">bureau-cer@univ-toulouse.fr</a>).</p>
      </div>
    `,
    choices: ["Je refuse de participer", "J'ai lu, compris et j'accepte de participer"],
    button_html: [
      '<button class="jspsych-btn" style="background:#64748b;color:#fff;margin:8px;">%choice%</button>',
      '<button class="jspsych-btn" style="background:#2563eb;color:#fff;font-weight:bold;margin:8px;">%choice%</button>'
    ],
    on_finish: function (data) {
      if (data.response === 0) {
        document.body.innerHTML = `
          <div style="display:flex;flex-direction:column;align-items:center;justify-content:center;min-height:100vh;padding:20px;text-align:center;font-family:sans-serif;color:#0f172a;background:#fff;">
            <h2>Participation annulée</h2>
            <p>Vous avez choisi de ne pas participer à cette étude. Aucune donnée n'a été enregistrée.</p>
            <p style="color:#64748b;">Redirection en cours vers l'université...</p>
          </div>
        `;
        setTimeout(() => {
          window.location.href = "https://www.univ-tlse2.fr/";
        }, 1500);
      }
    }
  });

  // ─── 1. PLEIN ÉCRAN ─────────────────────────────────────────────────────────
  timeline.push({
    type: jsPsychFullscreen,
    fullscreen_mode: true,
    message: `
      <div style="max-width:650px;margin:auto;text-align:center;line-height:1.6;">
        <p><strong>Bienvenue dans cette étude !</strong></p>
        <p>Pour la validité des mesures, merci de vous installer confortablement à <strong>environ une longueur de bras de votre écran</strong> (50 à 60 cm) et d'activer le son de votre ordinateur.</p>
        <p>L'expérience va démarrer en plein écran.</p>
      </div>
    `,
    button_label: "Passer en plein écran"
  });

  // ─── 2. DÉMOGRAPHIE & HONEYPOT ANTI-BOT ─────────────────────────────────────
  timeline.push({
    type: jsPsychSurveyMultiChoice,
    questions: [
      { prompt: "Quel est votre sexe ?", options: ["Homme", "Femme", "Non-binaire", "Autre", "Préfère ne pas répondre"], required: true },
      { prompt: "Quelle est votre tranche d'âge ?", options: ["Moins de 18 ans", "18-25 ans", "26-35 ans", "36-50 ans", "51 ans et plus"], required: true }
    ],
    preamble: `
      <div style="opacity: 0; position: absolute; top: 0; left: -9999px; height: 0; width: 0; z-index: -1; overflow: hidden;" aria-hidden="true">
        <label for="user_contact_confirmation">Veuillez laisser ce champ vide si vous êtes un humain :</label>
        <input type="text" id="user_contact_confirmation" name="user_contact_confirmation" tabindex="-1" autocomplete="off">
      </div>
    `,
    button_label: "Continuer",
    on_finish: function (data) {
      data.participant_sex = data.response.Q0;
      data.participant_age = data.response.Q1;

      const honeypotInput = document.getElementById("user_contact_confirmation");
      const honeypotVal = honeypotInput ? honeypotInput.value : "";
      if (honeypotVal && honeypotVal.trim() !== "") {
        botFlag = true;
      }

      if (data.rt && data.rt < 1200) {
        botFlag = true;
      }

      jsPsych.data.addProperties({ is_bot_detected: botFlag });
    }
  });

  // ─── 3. TEST AUDITIF ────────────────────────────────────────────────────────
  const AUDIO_TEST_TRIALS = 10;
  const AUDIO_TEST_THRESHOLD = 8;
  let audioTestCorrect = 0;
  let audioTestIndex = 0;
  let audioTestSequence = [];
  let audioTestPassed = false;

  function generateAudioTestSequence() {
    const seq = [];
    for (let i = 0; i < AUDIO_TEST_TRIALS / 2; i++) { seq.push('high'); seq.push('low'); }
    for (let i = seq.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [seq[i], seq[j]] = [seq[j], seq[i]];
    }
    return seq;
  }

  timeline.push({
    type: jsPsychHtmlButtonResponse,
    stimulus: `
      <p><strong>Test de perception auditive</strong></p>
      <p>Avant de démarrer la tâche visuelle, nous vérifions que vous entendez et distinguez bien les deux sons de l'expérience.</p>
      <p>Cliquez sur chaque bouton pour écouter les deux sons :</p>
      <div style="display:flex;gap:32px;justify-content:center;align-items:stretch;margin:24px 0;">
        <div style="display:flex;flex-direction:column;align-items:center;gap:12px;padding:20px 28px;border:1px solid #cbd5e1;border-radius:10px;background:#f8fafc;min-width:140px;">
          <span style="font-size:1em;font-weight:bold;color:#333;">Son Grave</span>
          <span style="font-size:2em;">🔽</span>
          <button id="playLow" type="button" class="jspsych-btn" style="background:#2563eb;font-size:0.95em;">🔊 Écouter</button>
        </div>
        <div style="display:flex;flex-direction:column;align-items:center;gap:12px;padding:20px 28px;border:1px solid #cbd5e1;border-radius:10px;background:#f8fafc;min-width:140px;">
          <span style="font-size:1em;font-weight:bold;color:#333;">Son Aigu</span>
          <span style="font-size:2em;">🔼</span>
          <button id="playHigh" type="button" class="jspsych-btn" style="background:#2563eb;font-size:0.95em;">🔊 Écouter</button>
        </div>
      </div>
      <p style="color:#64748b;font-size:0.9em;">Vérifiez que le volume de votre ordinateur est suffisant. Quand vous êtes prêt·e, cliquez ci-dessous.</p>
    `,
    choices: ["Démarrer le test sonore"],
    on_load: function () {
      document.getElementById("playLow").addEventListener("click", (e) => { e.stopPropagation(); playPitch(false); });
      document.getElementById("playHigh").addEventListener("click", (e) => { e.stopPropagation(); playPitch(true); });
    },
    on_finish: function () {
      audioTestCorrect = 0; audioTestIndex = 0;
      audioTestSequence = generateAudioTestSequence();
    }
  });

  timeline.push({
    type: jsPsychHtmlButtonResponse,
    stimulus: `
      <p><strong>Consigne pour le test sonore :</strong></p>
      <p>Vous allez entendre 10 sons successifs : écoutez chaque son, puis indiquez s'il est grave ou aigu.</p>
    `,
    choices: ["Commencer les 10 écoutes"]
  });

  const audioTestBlock = {
    timeline: [
      {
        timeline: [
          {
            type: jsPsychHtmlButtonResponse,
            stimulus: () => `<p>Son ${audioTestIndex + 1} / ${AUDIO_TEST_TRIALS}</p><p>Cliquez pour jouer le son.</p>`,
            choices: ["🔊 Écouter le son"],
            on_finish: () => { playPitch(audioTestSequence[audioTestIndex] === 'high'); }
          },
          {
            type: jsPsychHtmlButtonResponse,
            stimulus: () => `<p>Son ${audioTestIndex + 1} / ${AUDIO_TEST_TRIALS}</p><p>Ce son était-il <strong>grave</strong> ou <strong>aigu</strong> ?</p>`,
            choices: ["Grave 🔽", "Aigu 🔼"],
            on_finish: function (data) {
              const responded = data.response === 0 ? 'low' : 'high';
              const correct = audioTestSequence[audioTestIndex];
              if (responded === correct) audioTestCorrect++;
              audioTestIndex++;
            }
          }
        ],
        loop_function: () => audioTestIndex < AUDIO_TEST_TRIALS
      },
      {
        type: jsPsychHtmlButtonResponse,
        stimulus: function () {
          if (audioTestCorrect >= AUDIO_TEST_THRESHOLD) {
            return `
              <div style="max-width:550px;margin:auto;text-align:center;line-height:1.6;">
                <p style="font-size:1.3rem;">✅ <strong>Test réussi !</strong></p>
                <p>Votre score : <strong>${audioTestCorrect} / ${AUDIO_TEST_TRIALS}</strong>.</p>
                <p style="background:#eff6ff;border:1px solid #bfdbfe;color:#1e40af;padding:12px;border-radius:8px;font-size:0.95rem;">
                  🔊 <strong>Important :</strong> pensez à <strong>bien monter le volume sonore</strong> de votre ordinateur afin de percevoir clairement tous les sons durant l'expérience.
                </p>
              </div>
            `;
          } else {
            return `
              <div style="max-width:550px;margin:auto;text-align:center;line-height:1.6;">
                <p style="font-size:1.3rem;color:#b91c1c;">⚠️ <strong>Score insuffisant</strong></p>
                <p>Votre score : <strong>${audioTestCorrect} / ${AUDIO_TEST_TRIALS}</strong> (le minimum requis est de <strong>8 / 10</strong>).</p>
                <p style="color:#475569;font-size:0.95rem;">
                  Pour que vos données soient exploitables, il est indispensable de bien distinguer les deux sons. Veuillez augmenter le volume de votre ordinateur ou brancher un casque audio avant de recommencer.
                </p>
              </div>
            `;
          }
        },
        choices: function () {
          return audioTestCorrect >= AUDIO_TEST_THRESHOLD
            ? ["Continuer vers l'expérience"]
            : ["Recommencer le test sonore"];
        },
        data: { phase: "audio_test_result", condition_id: selectedCond.id },
        on_finish: function (data) {
          data.audio_test_score = audioTestCorrect;
          data.audio_test_passed = audioTestCorrect >= AUDIO_TEST_THRESHOLD;
          audioTestPassed = audioTestCorrect >= AUDIO_TEST_THRESHOLD;
          if (!audioTestPassed) {
            audioTestCorrect = 0;
            audioTestIndex = 0;
            audioTestSequence = generateAudioTestSequence();
          }
        }
      }
    ],
    loop_function: () => !audioTestPassed
  };

  timeline.push(audioTestBlock);

  // ─── 4. DÉMONSTRATION AVEC HALO DORÉ ───────────────────────────────────────
  timeline.push({
    type: jsPsychHtmlButtonResponse,
    stimulus: `
      <p><strong>Consignes de la tâche</strong></p>
      <p>4 disques vont se déplacer sur l'écran et rebondir contre les parois : 2 sont rapides et 2 sont lents.</p>
      <p>Chaque fois qu'un disque heurte un bord, il émet un <strong>son</strong>, soit <strong>grave</strong>, soit <strong>aigu</strong> aléatoirement.</p>
      <p><strong>Votre tâche : appuyer sur une touche (n'importe laquelle) dès que vous détectez le rebond d'un disque RAPIDE qui émet un son AIGU.</strong></p>
      <p>Les disques lents et les sons graves ne sont là que pour vous distraire : n'appuyez pas pour eux !</p>
      <p>Voici un aperçu : les 2 rapides clignotent <span style="color:red;">en rouge</span> et les 2 lents <span style="color:lightgreen;">en vert</span>.<br>
      Un <span style="color:#FFD700;font-weight:bold;">halo doré</span> apparaît autour des disques rapides uniquement lorsqu'ils émettent un son aigu.</p>
      <canvas id="welcomeCanvas" style="width:400px;height:300px;border:1px solid #222;display:block;margin:10px auto;"></canvas>

      <div id="soundToggleBox" style="margin:14px auto 0;padding:10px 18px;border:1px solid #94a3b8;border-radius:8px;background:#f1f5f9;display:inline-block;text-align:center;cursor:pointer;user-select:none;">
        <span id="soundToggleLabel" style="font-size:0.95em;color:#334155;">🔇 Activer le son de la démo</span>
      </div>
    `,
    choices: ["J'ai compris"],
    on_load: function () {
      let soundEnabled = false;
      const toggleBox = document.getElementById("soundToggleBox");
      const toggleLabel = document.getElementById("soundToggleLabel");
      if (toggleBox) {
        toggleBox.addEventListener("click", () => {
          soundEnabled = !soundEnabled;
          toggleLabel.textContent = soundEnabled ? "🔊 Son activé (cliquez pour couper)" : "🔇 Activer le son de la démo";
        });
      }

      const canvas = document.getElementById("welcomeCanvas");
      if (!canvas) return;
      const ctx = canvas.getContext("2d");
      canvas.width = 400; canvas.height = 300;
      canvas.style.backgroundColor = "#525252";
      const baseR = 10;
      const FLASH_DURATION = 400;
      const shapes = [];
      for (let j = 0; j < 4; j++) {
        const fast = j >= 2;
        const speed = fast ? 100 : 40;
        const baseColor = fast ? "red" : "green";
        const angle = Math.random() * 2 * Math.PI;
        shapes.push({
          x: canvas.width / 2 + (Math.random() - 0.5) * baseR * 2,
          y: canvas.height / 2 + (Math.random() - 0.5) * baseR * 2,
          dx: Math.cos(angle) * speed, dy: Math.sin(angle) * speed,
          baseColor, color: baseColor, radius: baseR,
          group: fast ? 2 : 1, lastRebound: null,
          pitch: Math.random() < 0.5 ? 'high' : 'low',
          flashUntil: 0
        });
      }
      let isPaused = false, blinkState = true;
      const blinkTimer = setInterval(() => {
        if (isPaused) return;
        blinkState = !blinkState;
        shapes.forEach(s => { s.color = blinkState ? s.baseColor : "black"; });
      }, 500);

      function triggerFlash(s, pitch) {
        if (s.group === 2 && pitch === 'high') s.flashUntil = performance.now() + FLASH_DURATION;
      }

      function update(dt) {
        if (isPaused) return;
        shapes.forEach(s => {
          s.x += s.dx * dt; s.y += s.dy * dt;
          if (s.x - s.radius / 2 <= 0) {
            s.x = s.radius / 2;
            if (s.lastRebound !== "left") { s.dx *= -1; const p = s.pitch; if (soundEnabled) handleRebound(s, null, "left"); triggerFlash(s, p); s.lastRebound = "left"; }
          } else if (s.x + s.radius / 2 >= canvas.width) {
            s.x = canvas.width - s.radius / 2;
            if (s.lastRebound !== "right") { s.dx *= -1; const p = s.pitch; if (soundEnabled) handleRebound(s, null, "right"); triggerFlash(s, p); s.lastRebound = "right"; }
          } else { if (s.lastRebound === "left" || s.lastRebound === "right") s.lastRebound = null; }

          if (s.y - s.radius / 2 <= 0) {
            s.y = s.radius / 2;
            if (s.lastRebound !== "top") { s.dy *= -1; const p = s.pitch; if (soundEnabled) handleRebound(s, null, "top"); triggerFlash(s, p); s.lastRebound = "top"; }
          } else if (s.y + s.radius / 2 >= canvas.height) {
            s.y = canvas.height - s.radius / 2;
            if (s.lastRebound !== "bottom") { s.dy *= -1; const p = s.pitch; if (soundEnabled) handleRebound(s, null, "bottom"); triggerFlash(s, p); s.lastRebound = "bottom"; }
          } else { if (s.lastRebound === "top" || s.lastRebound === "bottom") s.lastRebound = null; }
        });
      }

      function draw() {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        const now = performance.now();
        shapes.forEach(s => {
          if (s.group === 2 && now < s.flashUntil) {
            const progress = 1 - (s.flashUntil - now) / FLASH_DURATION;
            const ringRadius = s.radius / 2 + 4 + progress * 10;
            ctx.beginPath();
            ctx.arc(s.x, s.y, ringRadius, 0, 2 * Math.PI);
            ctx.strokeStyle = `rgba(255,215,0,${1 - progress})`;
            ctx.lineWidth = 3;
            ctx.stroke();
          }
          ctx.beginPath(); ctx.arc(s.x, s.y, s.radius / 2, 0, 2 * Math.PI);
          ctx.fillStyle = s.color; ctx.fill();
        });
        ctx.fillStyle = "black"; ctx.font = "20px Arial"; ctx.textAlign = "center";
        ctx.fillText("+", canvas.width / 2, canvas.height / 2);
      }

      let last = performance.now();
      function animate() {
        if (isPaused) return;
        const now = performance.now(); const dt = (now - last) / 1000; last = now;
        update(dt); draw(); requestAnimationFrame(animate);
      }
      animate();

      const proceedBtn = document.querySelector(".jspsych-btn");
      if (proceedBtn) {
        proceedBtn.addEventListener("click", () => {
          isPaused = true;
          clearInterval(blinkTimer);
        });
      }
    }
  });

  // ─── VIGNETTES & SVG HELPERS POUR QUESTIONS IB (PITCH / PULSE / VITESSE) ───
  let activeSpeedThumbCleanups = [];
  function cleanupSpeedThumbnails() {
    activeSpeedThumbCleanups.forEach(fn => fn());
    activeSpeedThumbCleanups = [];
  }

  function createSpeedThumbnailElement(speedVal, size) {
    const s = size || 90;
    const bg = "#525252";
    if (speedVal === 'slow' || speedVal === 'fast') {
      const canvas = document.createElement("canvas");
      canvas.width = s;
      canvas.height = s;
      canvas.style.cssText = `width:${s}px;height:${s}px;border-radius:6px;display:block;background:${bg};`;
      const ctx = canvas.getContext("2d");
      const r = 8;
      const vx = speedVal === 'fast' ? -52 : -20.8;
      let x = s - r - 4;
      const y = s / 2;
      let lastT = performance.now();
      let rafId = null;
      let stopped = false;

      function step(now) {
        if (stopped) return;
        const dt = Math.min((now - lastT) / 1000, 0.05);
        lastT = now;
        x += vx * dt;
        if (x - r < 0) {
          x = s + r;
        }

        ctx.clearRect(0, 0, s, s);
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, s, s);

        ctx.strokeStyle = "rgba(255, 255, 255, 0.22)";
        ctx.lineWidth = 2;
        const trailLen = speedVal === 'fast' ? 28 : 11;
        ctx.beginPath();
        ctx.moveTo(x + r, y);
        ctx.lineTo(x + r + trailLen, y);
        ctx.stroke();

        ctx.fillStyle = "#000000";
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fill();

        rafId = requestAnimationFrame(step);
      }

      rafId = requestAnimationFrame(step);
      activeSpeedThumbCleanups.push(() => {
        stopped = true;
        if (rafId) cancelAnimationFrame(rafId);
      });
      return canvas;
    }

    const wrapper = document.createElement("div");
    wrapper.innerHTML = `<svg width="${s}" height="${s}" viewBox="0 0 ${s} ${s}"><rect width="${s}" height="${s}" fill="${bg}" rx="6"/><line x1="14" y1="14" x2="${s-14}" y2="${s-14}" stroke="#aaa" stroke-width="3"/><line x1="${s-14}" y1="14" x2="14" y2="${s-14}" stroke="#aaa" stroke-width="3"/><text x="${s / 2}" y="${s - 10}" text-anchor="middle" fill="#aaa" font-size="11">Rien vu</text></svg>`;
    return wrapper.firstElementChild;
  }

  function getPulseSVG(pulseVal, size) {
    const s = size || 90;
    const cx = s / 2, cy = s / 2;
    const bg = "#525252";
    if (pulseVal === 'slow' || pulseVal === 'fast') {
      const cycles = pulseVal === 'fast' ? 4 : 2;
      let d = `M 12 ${cy}`;
      const usableW = s - 24;
      const segs = cycles * 4;
      const stepX = usableW / segs;
      const amp = s * 0.20;
      for (let i = 1; i <= segs; i++) {
        const x = 12 + i * stepX;
        const y = (i % 2 === 1) ? (cy - amp) : (cy + amp);
        d += ` L ${x.toFixed(1)} ${y.toFixed(1)}`;
      }
      return `
        <svg width="${s}" height="${s}" viewBox="0 0 ${s} ${s}">
          <rect width="${s}" height="${s}" fill="${bg}" rx="6"/>
          <path d="${d}" fill="none" stroke="#f8fafc" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/>
        </svg>
      `;
    }
    return `<svg width="${s}" height="${s}" viewBox="0 0 ${s} ${s}"><rect width="${s}" height="${s}" fill="${bg}" rx="6"/><line x1="14" y1="14" x2="${s-14}" y2="${s-14}" stroke="#aaa" stroke-width="3"/><line x1="${s-14}" y1="14" x2="14" y2="${s-14}" stroke="#aaa" stroke-width="3"/><text x="${cx}" y="${s - 10}" text-anchor="middle" fill="#aaa" font-size="11">Rien vu</text></svg>`;
  }

  function getPitchSVG(pitchVal, size) {
    const s = size || 90;
    const cx = s / 2, cy = s / 2;
    const bg = "#525252";
    if (pitchVal === '330hz') {
      return `
        <svg width="${s}" height="${s}" viewBox="0 0 ${s} ${s}">
          <rect width="${s}" height="${s}" fill="${bg}" rx="6"/>
          <text x="${cx}" y="${cy - 4}" text-anchor="middle" fill="#f8fafc" font-size="16" font-weight="bold">330 Hz</text>
          <text x="${cx}" y="${cy + 16}" text-anchor="middle" fill="#cbd5e1" font-size="12">Grave</text>
        </svg>
      `;
    }
    if (pitchVal === '660hz') {
      return `
        <svg width="${s}" height="${s}" viewBox="0 0 ${s} ${s}">
          <rect width="${s}" height="${s}" fill="${bg}" rx="6"/>
          <text x="${cx}" y="${cy - 4}" text-anchor="middle" fill="#f8fafc" font-size="16" font-weight="bold">660 Hz</text>
          <text x="${cx}" y="${cy + 16}" text-anchor="middle" fill="#cbd5e1" font-size="12">Aigu</text>
        </svg>
      `;
    }
    return `<svg width="${s}" height="${s}" viewBox="0 0 ${s} ${s}"><rect width="${s}" height="${s}" fill="${bg}" rx="6"/><line x1="14" y1="14" x2="${s-14}" y2="${s-14}" stroke="#aaa" stroke-width="3"/><line x1="${s-14}" y1="14" x2="14" y2="${s-14}" stroke="#aaa" stroke-width="3"/><text x="${cx}" y="${s - 10}" text-anchor="middle" fill="#aaa" font-size="11">Rien vu</text></svg>`;
  }

  function appendIBQuestions(trialNumber) {
    timeline.push({
      type: jsPsychSurveyMultiChoice,
      questions: [{ prompt: "Avez-vous remarqué quelque chose d'inhabituel lors de cet essai ?", options: ["OUI", "NON"], required: true }],
      button_label: "Continuer",
      data: { trial_number: trialNumber, question_type: "detection_ib" },
      on_finish: function (data) { data.participant_response_ib = data.response.Q0; }
    });

    timeline.push({
      type: jsPsychHtmlSliderResponse,
      stimulus: "Indiquez votre certitude quant à votre réponse OUI / NON :",
      labels: ["Pas du tout certain·e", "Totalement certain·e"],
      min: 0, max: 100, step: 1, slider_start: 50, require_movement: true,
      button_label: "Continuer",
      data: { trial_number: trialNumber, question_type: "confidence_detection" },
      on_finish: function (data) { data.confidence_detection = data.response; }
    });

    // 1. PITCH (330hz / 660hz / none) avec bouton d'écoute sur 330 Hz et 660 Hz
    timeline.push({
      type: jsPsychHtmlButtonResponse,
      stimulus: `<p>Quelle était la <strong>hauteur du son</strong> associé à cet objet ?</p><div id="pitch-options" style="display:flex;gap:16px;justify-content:center;align-items:flex-start;"></div>`,
      choices: ["Continuer"],
      button_html: '<button class="jspsych-btn" disabled>%choice%</button>',
      data: { trial_number: trialNumber, question_type: "pitch" },
      on_load: function () {
        lastChosenPitchIsHigh = true;
        const btn = document.querySelector(".jspsych-btn");
        const container = document.getElementById("pitch-options");
        const opts = [
          { val: '330hz', lab: '330 Hz', freq: 330 },
          { val: '660hz', lab: '660 Hz', freq: 660 },
          { val: 'none', lab: 'Rien vu', freq: null }
        ];
        opts.forEach(opt => {
          const w = document.createElement("div");
          w.style.cssText = "display:flex;flex-direction:column;align-items:center;gap:6px;cursor:pointer;padding:8px;border-radius:8px;border:2px solid transparent;";
          const audioBtnHtml = opt.freq
            ? `<button type="button" class="jspsych-btn pitch-preview-btn" data-freq="${opt.freq}" style="padding:4px 10px;font-size:0.8em;background:#2563eb;color:#fff;border-radius:6px;">🔊 Écouter</button>`
            : `<span style="height:26px;display:inline-block;"></span>`;

          w.innerHTML = `${getPitchSVG(opt.val, 90)}<span style="font-size:0.85em;font-weight:600;">${opt.lab}</span>${audioBtnHtml}`;

          const previewBtn = w.querySelector(".pitch-preview-btn");
          if (previewBtn) {
            previewBtn.addEventListener("click", (e) => {
              e.stopPropagation();
              const isHigh = opt.freq === 660;
              lastChosenPitchIsHigh = isHigh;
              playPitch(isHigh);
            });
          }

          w.onclick = () => {
            Array.from(container.children).forEach(d => { d.style.borderColor = "transparent"; d.style.backgroundColor = "transparent"; });
            w.style.borderColor = "#2ecc71"; w.style.backgroundColor = "rgba(46, 204, 113, 0.2)";
            btn.disabled = false;
            window._selectedPitch = opt.val;
            if (opt.val === '330hz') lastChosenPitchIsHigh = false;
            else if (opt.val === '660hz') lastChosenPitchIsHigh = true;
          };
          container.appendChild(w);
        });
      },
      on_finish: function (data) {
        data.participant_response_pitch = window._selectedPitch || null;
        if (data.participant_response_pitch === '330hz') lastChosenPitchIsHigh = false;
        else if (data.participant_response_pitch === '660hz') lastChosenPitchIsHigh = true;
        window._selectedPitch = null;
      }
    });

    timeline.push({
      type: jsPsychHtmlSliderResponse,
      stimulus: "Indiquez votre niveau de certitude quant au <strong>son</strong> choisi :",
      labels: ["Faible certitude", "Totale certitude"],
      min: 0, max: 100, step: 1, slider_start: 50, require_movement: true,
      button_label: "Continuer",
      data: { trial_number: trialNumber, question_type: "confidence_pitch" },
      on_finish: function (data) { data.confidence_pitch = data.response; }
    });

    // 2. PULSE (slow = 2 Hz / fast = 4 Hz / none) avec pré-écoute à la hauteur choisie
    timeline.push({
      type: jsPsychHtmlButtonResponse,
      stimulus: `<p>À quelle vitesse <strong>pulsait</strong> cet objet (en taille et en son) ?</p><div id="pulse-options" style="display:flex;gap:16px;justify-content:center;align-items:flex-start;"></div>`,
      choices: ["Continuer"],
      button_html: '<button class="jspsych-btn" disabled>%choice%</button>',
      data: { trial_number: trialNumber, question_type: "pulse" },
      on_load: function () {
        const btn = document.querySelector(".jspsych-btn");
        const container = document.getElementById("pulse-options");
        const opts = [
          { val: 'slow', lab: 'Lente', hz: 2 },
          { val: 'fast', lab: 'Rapide', hz: 4 },
          { val: 'none', lab: 'Rien vu', hz: null }
        ];
        opts.forEach(opt => {
          const w = document.createElement("div");
          w.style.cssText = "display:flex;flex-direction:column;align-items:center;gap:6px;cursor:pointer;padding:8px;border-radius:8px;border:2px solid transparent;";
          const audioBtnHtml = opt.hz
            ? `<button type="button" class="jspsych-btn pulse-preview-btn" data-hz="${opt.hz}" style="padding:4px 10px;font-size:0.8em;background:#2563eb;color:#fff;border-radius:6px;">🔊 Écouter</button>`
            : `<span style="height:26px;display:inline-block;"></span>`;

          w.innerHTML = `${getPulseSVG(opt.val, 90)}<span style="font-size:0.85em;font-weight:600;">${opt.lab}</span>${audioBtnHtml}`;

          const previewBtn = w.querySelector(".pulse-preview-btn");
          if (previewBtn) {
            previewBtn.addEventListener("click", (e) => {
              e.stopPropagation();
              playPulsePreview(opt.hz, lastChosenPitchIsHigh);
            });
          }

          w.onclick = () => {
            Array.from(container.children).forEach(d => { d.style.borderColor = "transparent"; d.style.backgroundColor = "transparent"; });
            w.style.borderColor = "#2ecc71"; w.style.backgroundColor = "rgba(46, 204, 113, 0.2)";
            btn.disabled = false;
            window._selectedPulse = opt.val;
          };
          container.appendChild(w);
        });
      },
      on_finish: function (data) {
        clearPulsePreviewTimers();
        data.participant_response_pulse = window._selectedPulse || null;
        window._selectedPulse = null;
      }
    });

    timeline.push({
      type: jsPsychHtmlSliderResponse,
      stimulus: "Indiquez votre niveau de certitude quant à la <strong>pulsation</strong> choisie :",
      labels: ["Faible certitude", "Totale certitude"],
      min: 0, max: 100, step: 1, slider_start: 50, require_movement: true,
      button_label: "Continuer",
      data: { trial_number: trialNumber, question_type: "confidence_pulse" },
      on_finish: function (data) { data.confidence_pulse = data.response; }
    });

    // 3. VITESSE (slow / fast / none) avec vignettes animées
    timeline.push({
      type: jsPsychHtmlButtonResponse,
      stimulus: `<p>Quelle était la <strong>vitesse</strong> de cet objet ?</p><div id="speed-options" style="display:flex;gap:16px;justify-content:center;"></div>`,
      choices: ["Continuer"],
      button_html: '<button class="jspsych-btn" disabled>%choice%</button>',
      data: { trial_number: trialNumber, question_type: "speed" },
      on_load: function () {
        cleanupSpeedThumbnails();
        const btn = document.querySelector(".jspsych-btn");
        const container = document.getElementById("speed-options");
        const opts = [
          { val: 'slow', lab: 'Lent' },
          { val: 'fast', lab: 'Rapide' },
          { val: 'none', lab: 'Rien vu' }
        ];
        opts.forEach(opt => {
          const w = document.createElement("div");
          w.style.cssText = "display:flex;flex-direction:column;align-items:center;cursor:pointer;padding:8px;border-radius:8px;border:2px solid transparent;";
          const thumbEl = createSpeedThumbnailElement(opt.val, 90);
          const labelEl = document.createElement("span");
          labelEl.style.cssText = "font-size:0.85em;margin-top:4px;";
          labelEl.textContent = opt.lab;
          w.appendChild(thumbEl);
          w.appendChild(labelEl);

          w.onclick = () => {
            Array.from(container.children).forEach(d => { d.style.borderColor = "transparent"; d.style.backgroundColor = "transparent"; });
            w.style.borderColor = "#2ecc71"; w.style.backgroundColor = "rgba(46, 204, 113, 0.2)";
            btn.disabled = false;
            window._selectedSpeed = opt.val;
          };
          container.appendChild(w);
        });

        btn.addEventListener("click", () => {
          cleanupSpeedThumbnails();
        }, { once: true });
      },
      on_finish: function (data) {
        cleanupSpeedThumbnails();
        data.participant_response_speed = window._selectedSpeed || null;
        window._selectedSpeed = null;
      }
    });

    timeline.push({
      type: jsPsychHtmlSliderResponse,
      stimulus: "Indiquez votre niveau de certitude quant à la <strong>vitesse</strong> choisie :",
      labels: ["Faible certitude", "Totale certitude"],
      min: 0, max: 100, step: 1, slider_start: 50, require_movement: true,
      button_label: "Continuer",
      data: { trial_number: trialNumber, question_type: "confidence_speed" },
      on_finish: function (data) { data.confidence_speed = data.response; }
    });
  }

  // ─── 5. MOTEUR D'ANIMATION UNIFIÉ + DÉTECTION PAR TOUCHE & TR EN TEMPS RÉEL ──
  function computeMedian(arr) {
    if (!arr || arr.length === 0) return null;
    const sorted = [...arr].sort((a, b) => a - b);
    const mid = Math.floor(sorted.length / 2);
    return sorted.length % 2 !== 0 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
  }

  function formatPerformanceFeedback(summary, headingLabel) {
    const s = summary || {
      hits_count: 0,
      true_rebounds: 0,
      detection_accuracy_pct: 100,
      false_alarms_count: 0,
      mean_rt_ms: null
    };
    const rtLabel = s.mean_rt_ms !== null ? `<strong>${s.mean_rt_ms} ms</strong>` : "aucune détection";
    return `
      <div style="max-width:520px;margin:auto;text-align:center;line-height:1.6;">
        <p><strong>${headingLabel}</strong></p>
        <p>Rebonds cibles détectés : <strong>${s.hits_count} / ${s.true_rebounds}</strong> (<strong>${s.detection_accuracy_pct}%</strong>)</p>
        <p>Temps de réponse moyen : ${rtLabel}</p>
        <p>Pressions hors-cible : <strong>${s.false_alarms_count}</strong></p>
      </div>
    `;
  }

  function buildTrackingTrial(config) {
    const requireKeyResponse = config.requireKeyResponse !== false;

    return {
      type: jsPsychHtmlKeyboardResponse,
      stimulus: `<canvas id="animationCanvas" width="800" height="600" style="width:800px;height:600px;border:1px solid #222;display:block;margin:auto;background-color:#525252;"></canvas>`,
      choices: "NO_KEYS",
      trial_duration: config.duration_ms,
      data: {
        trial_number: config.trial_number,
        is_training: config.is_training || false,
        require_key_response: requireKeyResponse
      },
      on_load: function () {
        const canvas = document.getElementById("animationCanvas");
        if (!canvas) return;
        const ctx = canvas.getContext("2d");
        const baseR = BASE_RADIUS;
        let isRunning = false;
        let usAudioActive = false;
        let usPulseAudioTimer = null;

        // Retour visuel par léger bandeau périphérique lors d'un appui clavier valide
        let keyFeedbackUntilPerfMs = 0;

        // Suivi temps réel des rebonds cibles (disque rapide group=2 + son aigu pitch='high')
        const targetReboundEvents = [];
        const allReboundEvents = [];
        const keyPressEvents = [];
        let usFirstVisibleElapsedMs = null;

        const shapes = [];
        for (let j = 0; j < 4; j++) {
          const fast = j >= 2;
          const speed = fast ? 200 : 80;
          const angle = Math.random() * 2 * Math.PI;
          shapes.push({
            id: `disk_${j}`,
            x: canvas.width / 2 + (Math.random() - 0.5) * baseR * 2,
            y: canvas.height / 2 + (Math.random() - 0.5) * baseR * 2,
            dx: Math.cos(angle) * speed,
            dy: Math.sin(angle) * speed,
            radius: baseR,
            color: "black",
            group: fast ? 2 : 1,
            pitch: Math.random() < 0.5 ? 'high' : 'low',
            lastRebound: null
          });
        }

        const unexpected = {
          x: canvas.width + BASE_RADIUS + 5,
          y: canvas.height / 2,
          speed: unexpectedSpeed
        };

        function getUnexpectedRadius(elapsed) {
          if (unexpectedSizeMode === 'pulsing' && pulseHz) {
            return (BASE_RADIUS * (1 + PULSE_AMPLITUDE * Math.sin(2 * Math.PI * pulseHz * (elapsed / 1000)))) / 2;
          }
          return BASE_RADIUS / 2;
        }

        function isUnexpectedVisuallyOnScreen(elapsed, r) {
          if (!config.allowUS || !hasUnexpected || elapsed <= US_VISUAL_START_MS) return false;
          return (unexpected.x + r > 0) && (unexpected.x - r < canvas.width);
        }

        function onRebound(shape, currentPitch, wall) {
          if (!isRunning) return;
          const elapsedMs = Math.round(performance.now() - startTime);
          const isTarget = (shape.group === 2 && currentPitch === 'high');

          allReboundEvents.push({
            elapsed_ms: elapsedMs,
            disk_id: shape.id,
            group: shape.group,
            speed_cond: shape.group === 2 ? 'fast' : 'slow',
            pitch: currentPitch,
            wall: wall,
            is_target: isTarget
          });

          if (isTarget) {
            targetReboundEvents.push({
              rebound_index: targetReboundEvents.length,
              elapsed_ms: elapsedMs,
              disk_id: shape.id,
              wall: wall,
              hit: false,
              rt_ms: null,
              key_press_index: null
            });
          }
        }

        function handleKeyDown(e) {
          if (!isRunning || !requireKeyResponse) return;
          if (e.repeat) return;

          const nowPerf = performance.now();
          keyFeedbackUntilPerfMs = nowPerf + KEY_FEEDBACK_DURATION_MS;

          const elapsedMs = Math.round(nowPerf - startTime);
          let matchedReboundIdx = null;
          let bestRt = null;

          // Recherche du rebond cible non encore apparié le plus récent dans [RT_MIN_MS, RT_MAX_MS]
          for (let i = targetReboundEvents.length - 1; i >= 0; i--) {
            const ev = targetReboundEvents[i];
            if (ev.hit) continue;
            const dt = elapsedMs - ev.elapsed_ms;
            if (dt >= RT_MIN_MS && dt <= RT_MAX_MS) {
              ev.hit = true;
              ev.rt_ms = dt;
              ev.key_press_index = keyPressEvents.length;
              matchedReboundIdx = ev.rebound_index;
              bestRt = dt;
              break;
            }
          }

          keyPressEvents.push({
            press_index: keyPressEvents.length,
            elapsed_ms: elapsedMs,
            key: e.key,
            code: e.code,
            matched_target_rebound_index: matchedReboundIdx,
            rt_ms: bestRt,
            is_hit: matchedReboundIdx !== null
          });
        }

        window.addEventListener("keydown", handleKeyDown);

        function triggerUnexpectedPulseSound() {
          if (!hasUnexpected || !usAudioHz) return;
          playPitch(usAudioHz === 660);
        }

        function startUnexpectedAudioLoop() {
          if (!hasUnexpected || !pulseHz || !usAudioHz || usPulseAudioTimer) return;
          usAudioActive = true;
          triggerUnexpectedPulseSound();
          const intervalMs = Math.round(1000 / pulseHz);
          usPulseAudioTimer = setInterval(() => {
            if (!isRunning || !usAudioActive) return;
            triggerUnexpectedPulseSound();
          }, intervalMs);
        }

        function stopUnexpectedAudioLoop() {
          usAudioActive = false;
          if (usPulseAudioTimer) {
            clearInterval(usPulseAudioTimer);
            usPulseAudioTimer = null;
          }
        }

        let startTime = performance.now();
        let lastFrame = startTime;

        function update(dt, elapsed) {
          shapes.forEach(s => {
            s.x += s.dx * dt; s.y += s.dy * dt;
            if (s.x - s.radius / 2 <= 0) {
              s.x = s.radius / 2;
              if (s.lastRebound !== "left") { s.dx *= -1; handleRebound(s, onRebound, "left"); s.lastRebound = "left"; }
            } else if (s.x + s.radius / 2 >= canvas.width) {
              s.x = canvas.width - s.radius / 2;
              if (s.lastRebound !== "right") { s.dx *= -1; handleRebound(s, onRebound, "right"); s.lastRebound = "right"; }
            } else { if (s.lastRebound === "left" || s.lastRebound === "right") s.lastRebound = null; }

            if (s.y - s.radius / 2 <= 0) {
              s.y = s.radius / 2;
              if (s.lastRebound !== "top") { s.dy *= -1; handleRebound(s, onRebound, "top"); s.lastRebound = "top"; }
            } else if (s.y + s.radius / 2 >= canvas.height) {
              s.y = canvas.height - s.radius / 2;
              if (s.lastRebound !== "bottom") { s.dy *= -1; handleRebound(s, onRebound, "bottom"); s.lastRebound = "bottom"; }
            } else { if (s.lastRebound === "top" || s.lastRebound === "bottom") s.lastRebound = null; }
          });

          if (config.allowUS && hasUnexpected && elapsed > US_VISUAL_START_MS) {
            unexpected.x += unexpected.speed * dt;
          }

          const currentR = getUnexpectedRadius(elapsed);
          const usVisible = isUnexpectedVisuallyOnScreen(elapsed, currentR);
          if (usVisible && usFirstVisibleElapsedMs === null) {
            usFirstVisibleElapsedMs = Math.round(elapsed);
          }

          if (usVisible && !usAudioActive) {
            startUnexpectedAudioLoop();
          } else if (!usVisible && usAudioActive) {
            stopUnexpectedAudioLoop();
          }
        }

        function draw(elapsed, nowPerf) {
          ctx.clearRect(0, 0, canvas.width, canvas.height);
          ctx.fillStyle = "black";
          shapes.forEach(s => {
            ctx.beginPath(); ctx.arc(s.x, s.y, s.radius / 2, 0, Math.PI * 2);
            ctx.fill();
          });

          const r = getUnexpectedRadius(elapsed);
          if (isUnexpectedVisuallyOnScreen(elapsed, r)) {
            ctx.fillStyle = unexpectedColor;
            ctx.beginPath();
            ctx.arc(unexpected.x, unexpected.y, r, 0, Math.PI * 2);
            ctx.fill();
          }

          ctx.fillStyle = "black"; ctx.font = "40px Arial"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
          ctx.fillText("+", canvas.width / 2, canvas.height / 2);

          // Léger bandeau périphérique tout autour du canvas à chaque appui clavier
          if (requireKeyResponse && nowPerf < keyFeedbackUntilPerfMs) {
            const remainingRatio = Math.max(0, (keyFeedbackUntilPerfMs - nowPerf) / KEY_FEEDBACK_DURATION_MS);
            const alpha = (0.26 * remainingRatio).toFixed(3);
            const borderWidth = 6;
            ctx.save();
            ctx.strokeStyle = `rgba(248, 250, 252, ${alpha})`;
            ctx.lineWidth = borderWidth;
            ctx.strokeRect(
              borderWidth / 2,
              borderWidth / 2,
              canvas.width - borderWidth,
              canvas.height - borderWidth
            );
            ctx.restore();
          }
        }

        function loop(now) {
          if (!isRunning) return;
          const dt = Math.min((now - lastFrame) / 1000, 0.05);
          lastFrame = now;
          const elapsed = now - startTime;
          update(dt, elapsed);
          draw(elapsed, now);
          requestAnimationFrame(loop);
        }

        function finalizeTrialMetrics() {
          window.removeEventListener("keydown", handleKeyDown);
          keyFeedbackUntilPerfMs = 0;
          stopUnexpectedAudioLoop();

          const totalTargets = targetReboundEvents.length;
          const hits = targetReboundEvents.filter(e => e.hit).length;
          const misses = totalTargets - hits;
          const falseAlarms = keyPressEvents.filter(k => !k.is_hit).length;
          const rts = targetReboundEvents.filter(e => e.hit && typeof e.rt_ms === "number").map(e => e.rt_ms);
          const meanRt = rts.length > 0 ? Math.round(rts.reduce((a, b) => a + b, 0) / rts.length) : null;
          const medianRt = rts.length > 0 ? Math.round(computeMedian(rts)) : null;
          const detectionPct = totalTargets > 0 ? Math.round((hits / totalTargets) * 100) : 100;

          // Première pression clavier survenant après l'apparition visuelle du stimulus inattendu
          let firstKeyAfterUsMs = null;
          if (usFirstVisibleElapsedMs !== null) {
            const afterPress = keyPressEvents.find(k => k.elapsed_ms >= usFirstVisibleElapsedMs);
            if (afterPress) {
              firstKeyAfterUsMs = afterPress.elapsed_ms - usFirstVisibleElapsedMs;
            }
          }

          return {
            true_rebounds: totalTargets,
            hits_count: hits,
            misses_count: misses,
            false_alarms_count: falseAlarms,
            total_key_presses: keyPressEvents.length,
            detection_accuracy_pct: detectionPct,
            mean_rt_ms: meanRt,
            median_rt_ms: medianRt,
            rts_ms: rts,
            us_first_visible_elapsed_ms: usFirstVisibleElapsedMs,
            first_key_after_us_ms: firstKeyAfterUsMs,
            target_rebound_events: targetReboundEvents,
            all_rebound_events: allReboundEvents,
            key_press_events: keyPressEvents
          };
        }

        let finalizedMetrics = null;

        setTimeout(() => {
          isRunning = true; startTime = performance.now(); lastFrame = startTime;
          requestAnimationFrame(loop);
        }, 500);

        setTimeout(() => {
          isRunning = false;
          finalizedMetrics = finalizeTrialMetrics();
          if (config.is_training) {
            window._lastTrainingSummary = finalizedMetrics;
          } else if (requireKeyResponse) {
            window._lastTrialSummary = finalizedMetrics;
          }
        }, config.duration_ms - 500);

        window._finalizeCurrentTrackingTrial = () => {
          isRunning = false;
          if (!finalizedMetrics) {
            finalizedMetrics = finalizeTrialMetrics();
          }
          if (config.is_training) {
            window._lastTrainingSummary = finalizedMetrics;
          } else if (requireKeyResponse) {
            window._lastTrialSummary = finalizedMetrics;
          }
          return finalizedMetrics;
        };
      },
      on_finish: function (data) {
        if (window._finalizeCurrentTrackingTrial) {
          const metrics = window._finalizeCurrentTrackingTrial();
          Object.assign(data, metrics);
          window._finalizeCurrentTrackingTrial = null;
        }
      }
    };
  }

  // ─── 6. ENTRAÎNEMENT AVEC INTRO ET FEEDBACK TR / DÉTECTION ──────────────────
  timeline.push({
    type: jsPsychHtmlButtonResponse,
    stimulus: `
      <p>Avant les essais réels, vous allez effectuer <strong>2 essais d'entraînement</strong> (20 secondes chacun).</p>
      <p>Les couleurs et le halo ne seront plus là pour vous aider.</p>
      <p>Appuyez sur une touche (n'importe laquelle) <strong>dès que vous détectez le rebond d'un disque rapide avec un son aigu</strong>.</p>
    `,
    choices: ["Démarrer l'entraînement"]
  });

  for (let trainIdx = 1; trainIdx <= 2; trainIdx++) {
    timeline.push(buildTrackingTrial({
      trial_number: `train_${trainIdx}`,
      is_training: true,
      allowUS: false,
      duration_ms: 20000,
      requireKeyResponse: true
    }));

    timeline.push({
      type: jsPsychHtmlButtonResponse,
      stimulus: function () {
        return formatPerformanceFeedback(
          window._lastTrainingSummary,
          `Résumé de l'essai d'entraînement ${trainIdx} :`
        );
      },
      choices: ["Continuer"],
      data: { trial_number: `train_${trainIdx}`, is_training: true, question_type: "training_feedback" }
    });
  }

  // ─── 7. TRANSITION VERS LES ESSAIS RÉELS ────────────────────────────────────
  timeline.push({
    type: jsPsychHtmlButtonResponse,
    stimulus: `
      <p>L'entraînement est terminé. Les essais suivants dureront <strong>30 secondes</strong>.</p>
      <p>Appuyez sur une touche dès que vous détectez le rebond d'un disque <strong>rapide</strong> produisant un son <strong>aigu</strong>.</p>
      <p>Répondez avec précision et le plus rapidement possible à chaque rebond cible.</p>
    `,
    choices: ["Prêt !"]
  });

  // ─── 8. LES 5 ESSAIS EXPÉRIMENTAUX ──────────────────────────────────────────
  for (let t = 1; t <= 5; t++) {
    const isFreeObservationTrial = (t === 5);

    timeline.push({
      type: jsPsychHtmlButtonResponse,
      stimulus: `<p>${!isFreeObservationTrial ? "<strong>Prêt pour l'essai suivant ?</strong>" : "Consigne modifiée : Observez simplement l'écran, <strong>plus besoin d'appuyer sur une touche.</strong>"}</p>`,
      choices: ["Continuer"]
    });

    const hasUSTrial = (t >= 3);
    timeline.push(buildTrackingTrial({
      trial_number: t,
      is_training: false,
      allowUS: hasUSTrial,
      duration_ms: 30000,
      requireKeyResponse: !isFreeObservationTrial
    }));

    if (!isFreeObservationTrial) {
      timeline.push({
        type: jsPsychHtmlButtonResponse,
        stimulus: function () {
          return formatPerformanceFeedback(
            window._lastTrialSummary,
            `Résumé de l'essai ${t} :`
          );
        },
        choices: ["Continuer"],
        data: { trial_number: t, is_training: false, question_type: "trial_feedback" }
      });
    }

    if (t >= 3) {
      appendIBQuestions(t);
    }
  }

  // ─── 9. CONNAISSANCE DU PARADIGME ───────────────────────────────────────────
  timeline.push({
    type: jsPsychSurveyMultiChoice,
    questions: [{ prompt: "Connaissiez-vous déjà ce type d'expérience (ex. le gorille invisible) ?", options: ["Oui", "Non"], required: true }],
    button_label: "Terminer",
    on_finish: function (data) { data.participant_prior_knowledge = data.response.Q0; }
  });

  // ─── 10. SAUVEGARDE FIREBASE & EXPORT INTERACTIONS ──────────────────────────
  timeline.push({
    type: jsPsychHtmlKeyboardResponse,
    stimulus: `
      <div style="max-width:600px;margin:auto;text-align:center;padding-top:40px;">
        <h2>Merci pour votre participation !</h2>
        <p id="save-status">Enregistrement des données sur le serveur, veuillez patienter...</p>
      </div>
    `,
    choices: "NO_KEYS",
    trial_duration: 3000,
    on_load: function () {
      if (document.fullscreenElement) document.exitFullscreen().catch(() => {});

      const payload = {
        subject_id: subject_id,
        is_bot_flag: botFlag,
        condition_id: selectedCond.id,
        response_mode: "per_rebound_key_rt",
        trials: jsPsych.data.get().values(),
        interactions: jsPsych.data.getInteractionData().values()
      };

      if (db) {
        db.ref("experiment_data/" + subject_id).set(payload)
          .then(() => {
            const el = document.getElementById("save-status");
            if (el) el.innerHTML = "✅ Données enregistrées ! Redirection en cours...";
            setTimeout(() => { window.location.href = "https://www.univ-tlse2.fr/"; }, 1500);
          })
          .catch((err) => {
            console.error("Erreur Firebase :", err);
            setTimeout(() => { window.location.href = "https://www.univ-tlse2.fr/"; }, 2000);
          });
      } else {
        setTimeout(() => { window.location.href = "https://www.univ-tlse2.fr/"; }, 1500);
      }
    }
  });

  // ─── LANCEMENT ──────────────────────────────────────────────────────────────
  jsPsych.run(timeline);
}
