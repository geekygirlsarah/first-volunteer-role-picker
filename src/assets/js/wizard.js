(function() {
  const form = document.getElementById('wizard');
  const resultsSection = document.getElementById('results');
  const programContainer = document.getElementById('programResults');
  const startOverBtn = document.getElementById('startOver');
  const prevBtn = document.getElementById('prevBtn');
  const nextBtn = document.getElementById('nextBtn');
  const submitBtn = document.getElementById('submitBtn');
  const steps = Array.from(form?.querySelectorAll('fieldset.step') || []);
  const keys = (window.CRITERIA?.criteria || []).map(c => c.key);
  let current = 0;

  function showStep(idx) {
    current = Math.max(0, Math.min(idx, steps.length - 1));
    steps.forEach((fs, i) => fs.classList.toggle('active', i === current));
    // Button visibility
    prevBtn.style.visibility = current === 0 ? 'hidden' : 'visible';
    const last = current === steps.length - 1;
    nextBtn.style.display = last ? 'none' : '';
    submitBtn.style.display = last ? '' : 'none';
    // Enable next only when an option is chosen
    updateNextEnabled();
  }

  function selectedValueForStep(i) {
    const name = keys[i];
    const sel = form.querySelector(`input[name="${CSS.escape(name)}"]:checked`);
    return sel?.value ?? null;
  }

  function updateNextEnabled() {
    const hasValue = !!selectedValueForStep(current);
    nextBtn.disabled = !hasValue;
    submitBtn.disabled = !hasValue;
  }

  function goNext() {
    if (!selectedValueForStep(current)) return;
    if (current < steps.length - 1) {
      showStep(current + 1);
    } else {
      // last step -> submit
      form.requestSubmit(submitBtn);
    }
  }

  function goPrev() {
    if (current > 0) showStep(current - 1);
  }

  function resetWizard() {
    form.reset();
    resultsSection.hidden = true;
    form.hidden = false;
    programContainer.innerHTML = '';
    showStep(0);
  }

  // Initialize wizard
  if (steps.length) {
    showStep(0);
    // Auto-advance when a choice is made for the current step
    form.addEventListener('change', (e) => {
      const t = e.target;
      if (t && t.matches('input[type="radio"]')) {
        // Only auto-advance if the change belongs to the current fieldset
        const fs = t.closest('fieldset');
        if (fs && steps[current] === fs) {
          // Small delay to let users see selection
          updateNextEnabled();
          setTimeout(() => goNext(), 100);
        } else {
          updateNextEnabled();
        }
      }
    });
    prevBtn.addEventListener('click', goPrev);
    nextBtn.addEventListener('click', goNext);
  }

  /**
   * Compute score per role (0..100).
   * Per criterion we use: perScore = maxPerCrit - |role - user|
   * where ratings are in [0..2]. maxPerCrit = 2. Then normalized to percentage.
   */
  function scoreRole(role, user, critKeys) {
    const maxPer = 2;
    let sum = 0;
    let maxSum = 0;
    const breakdown = {};
    for (const k of critKeys) {
      const r = Number(role.ratings?.[k] ?? 0);
      const u = Number(user[k] ?? 0);
      const s = Math.max(0, maxPer - Math.abs(r - u));
      breakdown[k] = { role: r, you: u, score: s };
      sum += s;
      maxSum += maxPer;
    }
    const pct = Math.round((sum / maxSum) * 100);
    return { score: pct, breakdown };
  }

  function renderResults(grouped) {
    programContainer.innerHTML = '';
    const programs = (window.CRITERIA.programs || []).map(p => p.key);
    const labelFor = key => (window.CRITERIA.programs.find(p => p.key === key)?.label || key);

    for (const progKey of programs) {
      const list = grouped[progKey] || [];
      if (!list.length) continue;

      const sec = document.createElement('section');
      sec.innerHTML = `
        <h3>${labelFor(progKey)} Top Matches</h3>
        <div class="grid grid-2">
          ${list.map(item => {
            const tags = (item.role.programs || []).map(p=>`<span class="tag">${p}</span>`).join(' ');
            const url = item.role.url ? String(item.role.url) : '';
            return `
              <article>
                <header>
                  <strong>${item.role.name}</strong>
                  <span class="tag" style="float:right">${item.score}% match</span>
                </header>
                <p class="small">${item.role.description || ''}</p>
                <p>${tags}</p>
                ${url ? `<p class="small"><a href="${escapeHtml(url)}" target="_blank" rel="noopener">Read more</a></p>` : ''}
                <details>
                  <summary>See why</summary>
                  <table>
                    <thead>
                      <tr><th>Criterion</th><th>You</th><th>Role</th></tr>
                    </thead>
                    <tbody>
                      ${Object.entries(item.breakdown).map(([k, b]) => `
                        <tr>
                          <td>${labelForCriterion(k)}</td>
                          <td>${formatValFor(k, b.you)}</td>
                          <td>${formatValFor(k, b.role)}</td>
                        </tr>
                      `).join('')}
                    </tbody>
                  </table>
                </details>
              </article>`;
          }).join('')}
        </div>
      `;
      programContainer.appendChild(sec);
    }
  }

  function escapeHtml(s) {
    return String(s)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#039;');
  }

  function labelForCriterion(key) {
    const c = (window.CRITERIA.criteria || []).find(c => c.key === key);
    return c?.question || key;
  }

  function optionsForCriterion(key) {
    const c = (window.CRITERIA.criteria || []).find(c => c.key === key);
    return (c?.options && c.options.length ? c.options : (window.CRITERIA.scale.options || []));
  }

  function formatValFor(key, v) {
    // Map back to nearest option label using distance against per-criterion options
    const opts = optionsForCriterion(key);
    let best = opts[0];
    let bestd = Infinity;
    for (const o of opts) {
      const d = Math.abs(Number(o.value) - Number(v));
      if (d < bestd) { bestd = d; best = o; }
    }
    return best?.label ?? String(v);
  }

  form?.addEventListener('submit', (e) => {
    e.preventDefault();
    const data = new FormData(form);
    const user = {};
    const critKeys = (window.CRITERIA.criteria || []).map(c => c.key);
    for (const k of critKeys) {
      user[k] = Number(data.get(k));
    }

    const scored = (window.ROLES || []).map(role => {
      const { score, breakdown } = scoreRole(role, user, critKeys);
      return { role, score, breakdown };
    });

    // Group by program and sort each desc
    const grouped = {};
    for (const item of scored) {
      for (const p of (item.role.programs || ['OTHER'])) {
        if (!grouped[p]) grouped[p] = [];
        grouped[p].push(item);
      }
    }
    for (const k of Object.keys(grouped)) {
      grouped[k].sort((a,b) => b.score - a.score);
      // Keep top 10 for brevity
      grouped[k] = grouped[k].slice(0, 10);
    }

    renderResults(grouped);
    resultsSection.hidden = false;
    form.hidden = true;
    resultsSection.scrollIntoView({ behavior: 'smooth', block: 'start' });
  });

  form?.addEventListener('reset', () => {
    programContainer.innerHTML = '';
    resultsSection.hidden = true;
    form.hidden = false;
    showStep(0);
  });

  startOverBtn?.addEventListener('click', () => {
    resetWizard();
  });
})();
