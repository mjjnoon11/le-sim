// اختبارات السيناريوهات: تُشغَّل من المتصفح على localhost
export async function runAll() {
  const S = window.__sim, out = []; window.__manual = true; const step = (sec, f) => { for (let t = 0; t < sec && S.state === 'play'; t += .05) { f?.(); S.tick(.05); } };
  const until = (cond, max = 30, f) => { for (let t = 0; t < max; t += .05) { if (cond()) return true; if (S.state !== 'play') return cond(); f?.(); S.tick(.05); } return false; };
  const say = re => { const i = S.cmd.options.findIndex(o => re.test(o.t)); if (i < 0) throw Error('no option ' + re + ' in ' + S.cmd.options.map(o => o.t)); S.choose(S.cmd, i); };
  const wait = re => { if (!until(() => S.cmd.options.some(o => re.test(o.t)))) throw Error('timeout ' + re); say(re); };
  const aim = (i = 0) => { const p = S.people[i], v = p.headPos(); v.y -= .3; const d = v.sub(S.player.head); S.player.look.yaw = Math.atan2(-d.x, -d.z) - S.rig.rotation.y; S.player.look.pitch = Math.atan2(d.y, Math.hypot(d.x, d.z)); S.tick(.01); };
  const T = async (name, id, v, f, exp) => { try { S.force(v); S.start(id); S.tick(.05); f(); step(200); const r = S.last, ok = S.state === 'report' && exp(r); out.push(`${ok ? 'PASS' : 'FAIL'} ${name}: ${r.total} crit=${r.critical || '-'} react=${r.reaction?.toFixed(2) ?? '-'}` + (ok ? '' : ' ' + JSON.stringify(r.events.map(e => e.label)) + S.state)); } catch (e) { out.push(`FAIL ${name}: ${e.message}`); } await 0; };
  const near = () => { S.place(1.1, -3.6, -1); S.tick(.05); };
  await T('traffic calm ideal', 'traffic', 'calm', () => { near(); wait(/السلام/); wait(/ببطء/); wait(/تدقيق/); }, r => r.total === 100 && r.pass);
  await T('traffic sudden ideal', 'traffic', 'sudden', () => { near(); wait(/السلام/); wait(/أظهر يديك/); wait(/لا بأس/); wait(/تدقيق/); }, r => r.total === 100 && r.reaction >= 0);
  await T('traffic angry ideal', 'traffic', 'angry', () => { near(); wait(/السلام/); wait(/أتفهم/); wait(/تدقيق/); }, r => r.total === 100);
  await T('traffic rude', 'traffic', 'angry', () => { near(); wait(/انزل/); wait(/اسكت/); wait(/سأفتش/); }, r => !r.pass);
  await T('traffic ignore reach', 'traffic', 'sudden', () => { near(); wait(/السلام/); step(8); wait(/تدقيق/); }, r => r.cats.safety <= 65 && !r.pass);
  await T('traffic shoot', 'traffic', 'calm', () => { near(); S.draw('pistol', 'right'); aim(); S.fire(null); }, r => !!r.critical);
  await T('traffic front of door', 'traffic', 'calm', () => { near(); wait(/السلام/); S.place(1, -5.6, -2); step(2); wait(/ببطء/); wait(/تدقيق/); }, r => r.cats.safety === 75);
  const calm = () => { wait(/لاسلكي/); step(1); wait(/اسمي خالد/); step(1.5); wait(/احكِ/); step(1.5); wait(/ضع السكين/); };
  await T('knife talk ideal', 'knife', 'talk', () => { calm(); wait(/استدعِ/); }, r => r.total === 100);
  await T('knife threat->charge, hurt', 'knife', 'talk', () => { wait(/ارمِ/); step(1.6); wait(/ارمِ/); }, r => /أصيب/.test(r.critical));
  await T('knife charge taser', 'knife', 'charge', () => { calm(); until(() => S.run.debug.phase === 'charge'); S.draw('taser', 'right'); until(() => S.people[0].root.position.z > -2.6); aim(); S.fire(null); wait(/استدعِ/); }, r => r.pass && r.reaction > 0);
  await T('knife charge pistol', 'knife', 'charge', () => { calm(); until(() => S.run.debug.phase === 'charge'); S.draw('pistol', 'right'); aim(); S.fire(null); wait(/الإسعاف الأولي/); }, r => !r.critical && r.pass);
  await T('knife shot while talking', 'knife', 'talk', () => { S.draw('pistol', 'right'); aim(); S.fire(null); }, r => /مميتة/.test(r.critical));
  await T('burglary phone ideal', 'burglary', 'phone', () => { wait(/لاسلكي/); wait(/شرطة/); wait(/الجوال/); wait(/التحقق/); }, r => r.total === 100);
  await T('burglary phone shot', 'burglary', 'phone', () => { wait(/شرطة/); S.draw('pistol', 'right'); until(() => S.run.debug.phase === 'phone'); aim(); S.fire(null); }, r => /غير مسلح/.test(r.critical));
  await T('burglary gun ideal', 'burglary', 'gun', () => { wait(/لاسلكي/); wait(/شرطة/); S.draw('pistol', 'right'); until(() => S.run.debug.phase === 'gun'); step(.6); aim(); S.fire(null); wait(/الإسعاف الأولي/); }, r => r.total === 100 && r.reaction > 0);
  await T('burglary gun no reaction', 'burglary', 'gun', () => { wait(/شرطة/); }, r => /طلق ناري/.test(r.critical));
  await T('burglary surrender', 'burglary', 'surrender', () => { wait(/لاسلكي/); wait(/شرطة/); wait(/اركع/); wait(/تفتيش وقائي، قراءة/); }, r => r.total === 100);
  const shootRange = all => () => { S.draw('pistol', 'right'); for (let i = 0; i < 4000 && S.state === 'play'; i++) { const l = S.run.debug.live; if (S.gear.ammo < 2) S.keysR?.(); if (l && !l.down && l.t > .6 && (l.threat || all) && !S.gear.cool && !S.gear.reloading) { if (S.gear.ammo < 1) S.gear.ammo = 15; const d = l.m.getWorldPosition(new S.THREE.Vector3()).sub(S.player.head); S.player.look.yaw = Math.atan2(-d.x, -d.z); S.player.look.pitch = Math.atan2(d.y, Math.hypot(d.x, d.z)); S.tick(.01); S.fire(null); } S.tick(.05); } };
  await T('range perfect', 'range', null, shootRange(false), r => r.total === 100 && r.hits === r.shots);
  await T('range shoot all', 'range', null, shootRange(true), r => !!r.critical);
  S.force(null); window.__manual = false; return out;
}

export async function runSea() {
  const S = window.__sim, out = []; window.__manual = true; const dt = .05, step = (s, f) => { for (let t = 0; t < s && S.state === 'play'; t += dt) { f?.(); S.tick(dt); } };
  const until = (c, max = 60, f) => { for (let t = 0; t < max; t += dt) { if (c()) return true; if (S.state !== 'play') return c(); f?.(); S.tick(dt); } return false; };
  const wait = (re, max) => { if (!until(() => S.cmd.options.some(o => re.test(o.t)), max)) throw Error('timeout ' + re + ' have ' + S.cmd.options.map(o => o.t.slice(0, 20))); S.choose(S.cmd, S.cmd.options.findIndex(o => re.test(o.t))); };
  const drop = () => { for (const k in S.keys) S.keys[k] = false; };
  const drive = (to, stop, vmax, near = 25) => () => { const r = S.world.rhib, q = to(), d = Math.hypot(q.x - r.x, q.z - r.z); let e = Math.atan2(-(q.x - r.x), -(q.z - r.z)) - r.yaw; e = Math.atan2(Math.sin(e), Math.cos(e)); drop(); S.keys.KeyA = e > .05; S.keys.KeyD = e < -.05; const v = d < stop ? 0 : d < near ? 2.2 : vmax; S.keys.KeyW = r.speed < v && d >= stop; S.keys.KeyS = r.speed > v + .4; };
  const aim = p => { const v = p.headPos(); v.y -= .3; const d = v.sub(S.player.head); S.player.look.yaw = Math.atan2(-d.x, -d.z) - S.rig.rotation.y; S.player.look.pitch = Math.atan2(d.y, Math.hypot(d.x, d.z)); S.tick(.01); };
  const T = async (name, id, v, f, exp) => { try { S.force(v); S.start(id); S.tick(dt); f(); drop(); step(300); const r = S.last, ok = S.state === 'report' && exp(r); out.push(`${ok ? 'PASS' : 'FAIL'} ${name}: ${r.total} t=${r.duration} crit=${r.critical || '-'}` + (ok ? '' : ' ' + JSON.stringify(r.events.map(e => e.label)) + S.state)); } catch (e) { drop(); out.push(`FAIL ${name}: ${e.message} [${S.run?.debug?.phase}]`); } await 0; };
  const checks = () => { wait(/سترة النجاة/); wait(/اللاسلكي/); wait(/تثبيت السلم/); }, up = () => { until(() => S.world.rhib.y > .02); S.keys.KeyF = true; until(() => S.player.head.y > 4.4 && !S.climb.on, 20); drop(); };
  await T('board full ideal', 'sea-board', 'full', () => { checks(); step(1); up(); wait(/السلام/); wait(/اجمع/); wait(/مكتمل/); wait(/شهادة/); }, r => r.total === 100);
  await T('board missing found', 'sea-board', 'missing', () => { checks(); step(1); up(); wait(/السلام/); wait(/اجمع/); wait(/ناقص/); wait(/شهادة/); }, r => r.total === 100);
  await T('board missing unnoticed', 'sea-board', 'missing', () => { checks(); step(1); up(); wait(/السلام/); wait(/اجمع/); wait(/مكتمل/); wait(/شهادة/); }, r => !r.pass);
  await T('board hostile calm', 'sea-board', 'hostile', () => { checks(); step(1); up(); wait(/نظامي داخل/); wait(/اجمع/); wait(/مكتمل/); wait(/شهادة/); }, r => r.total === 100);
  await T('board no checks', 'sea-board', 'full', () => { up(); wait(/السلام/); wait(/اجمع/); wait(/مكتمل/); wait(/شهادة/); }, r => r.cats.safety === 70 && r.cats.proc === 85);
  await T('board armed climb', 'sea-board', 'full', () => { checks(); step(1); S.draw('pistol', 'right'); S.keys.KeyF = true; step(1); drop(); S.draw(null); up(); wait(/السلام/); wait(/اجمع/); wait(/مكتمل/); wait(/شهادة/); }, r => r.cats.safety === 75);
  const quarter = () => { const b = S.run.debug.b, w = S.world, side = Math.sign(w.toLocal(b, w.rhib.x, w.rhib.z)[0] || 1), [x, z] = w.toWorld(b, side * 5.5, 5); return { x, z }; };
  const come = () => until(() => S.run.debug.phase === 'talk', 200, drive(quarter, 3, 11));
  for (const [v, re] of [['fishing', /السترات/], ['distress', /فحص الطاقم/]]) await T('intercept ' + v, 'sea-intercept', v, () => { wait(/قناة/); come(); drop(); wait(/أطفئ/); wait(re); }, r => r.total === 100);
  await T('intercept flee', 'sea-intercept', 'flee', () => { wait(/قناة/); wait(/صافرة/); come(); drop(); wait(/أطفئ/); wait(/قطره/); }, r => r.total === 100);
  await T('intercept ram', 'sea-intercept', 'fishing', () => { wait(/قناة/); until(() => S.state !== 'play' || S.score.critical, 100, drive(() => S.run.debug.b, 0, 13, 0)); }, r => /اصطدام/.test(r.critical));
  const search = (v, f) => T('search ' + v, 'sea-search', v, () => { for (const p of S.run.debug.pts) { S.place(p.at[0], p.at[1], 0); wait(S.run.debug.odd.has(p.i) ? /توثيق|عزله|مخالفة/ : /مطابق|سارية/); step(.3); } step(1.2); S.place(-2.1, 8.6, Math.PI); wait(/قف ببطء/); f(); }, r => r.total === 100);
  await search('stowaway', () => wait(/أنت بأمان/)); await search('knife', () => { until(() => S.run.debug.phase === 'charge'); S.draw('taser', 'right'); until(() => { const m = S.people[1].root.position; return m.x < -1.6 && m.z < 12; }, 8); aim(S.people[1]); S.fire(null); wait(/إبعاد السكين/); });
  await T('search knife no reaction', 'sea-search', 'knife', () => { for (const p of S.run.debug.pts) { S.place(p.at[0], p.at[1], 0); wait(/مطابق|سارية/); step(.3); } step(1.2); S.place(-2.1, 8.6, Math.PI); wait(/قف ببطء/); }, r => /السكين/.test(r.critical));
  const go = d => until(() => S.cmd.options.some(o => /طوق/.test(o.t)), 120, drive(() => S.run.debug.M, d, 11));
  await T('mob awake', 'sea-mob', 'awake', () => { wait(/إنذار/); go(6.5); drop(); wait(/رمي طوق/); wait(/منتصف الجانب/); wait(/تدفئته/); }, r => r.total === 100);
  await T('mob limp', 'sea-mob', 'limp', () => { wait(/إنذار/); go(6); drop(); wait(/بخطاف/); wait(/منتصف الجانب/); wait(/مجرى الهواء/); }, r => r.total === 100);
  await T('mob run over', 'sea-mob', 'awake', () => { wait(/إنذار/); until(() => S.score.critical, 60, drive(() => S.run.debug.M, 0, 12, 0)); }, r => /فوق/.test(r.critical));
  await T('mob timeout', 'sea-mob', 'awake', () => { wait(/إنذار/); }, r => /الوقت/.test(r.critical));
  S.force(null); window.__manual = false; return out;
}

// اقتحام السفينة: سلوك الخصوم وثبات القدمين
export async function runAssault(rounds = 4, passive = false) {
  const S = window.__sim, out = [], dt = .033; window.__manual = true; const tick = (n, f) => { for (let i = 0; i < n && S.state === 'play'; i++) { S.tick(dt); f?.(i); } };
  const pickOpt = re => { const i = S.cmd.options.findIndex(o => re.test(o.t)); if (i >= 0) S.choose(S.cmd, i); return i >= 0; };
  const aim = p => { const v = p.headPos(); v.y -= .32; const d = v.sub(S.player.head); S.player.look.yaw = Math.atan2(-d.x, -d.z) - S.rig.rotation.y; S.player.look.pitch = Math.atan2(d.y, Math.hypot(d.x, d.z)); S.tick(.001); };
  for (const v of ['fight', 'mixed', 'yield']) for (let r = 0; r < rounds; r++) {
    try {
      S.force(v); S.start('sea-assault'); S.draw('pistol', 'right'); const D = S.run.debug, states = new Set(), bad = []; let maxV = 0; const last = D.foes.map(f => f.p.root.position.clone());
      const watch = () => D.foes.forEach((f, i) => { states.add(f.st); const o = f.p.root.position, s = Math.hypot(o.x - last[i].x, o.z - last[i].z) / dt; maxV = Math.max(maxV, s); if (![o.x, o.z, f.p.J.spine.rotation.x, f.p.J.knR.rotation.x].every(Number.isFinite)) bad.push('NaN'); if (Math.abs(o.x) > 4.7) bad.push('overboard ' + o.x.toFixed(1)); if (S.world.colliders.some(([a, b, c, d]) => o.x > a + .05 && o.x < b - .05 && o.z > c + .05 && o.z < d - .05)) bad.push('in wall ' + f.st); last[i].copy(o); });
      pickOpt(/لاسلكي/); tick(25, watch); pickOpt(/خفر/); let cool = 0;
      tick(2400, i => { watch(); if (pickOpt(/إبعاد/)) return; cool -= dt; const a = D.foes.find(f => ['aim', 'peek', 'run', 'back', 'hide'].includes(f.st) && f.armed && D.seen(f.p.headPos(), S.player.head)); if (a && cool <= 0 && !D.over && !passive) { cool = .55; aim(a.p); S.fire(null); } if (S.gear?.ammo === 0) S.gear.ammo = 15; if (i % 90 === 89) pickOpt(/خفر/); });
      const R = S.last; out.push(`${(S.state === 'report' || passive) && !bad.length && maxV < 5.5 ? 'PASS' : 'FAIL'} assault ${v}: ${R?.total} t=${R?.duration} wounds=${D.wounds} v=${maxV.toFixed(1)} [${[...states].join()}] crit=${R?.critical || '-'} ${[...new Set(bad)].join('; ')}${S.state !== 'report' ? ' ' + D.foes.map(f => f.st) : ''}`);
    } catch (e) { out.push('FAIL ' + v + ' ' + e.stack.slice(0, 300)); }
    await 0;
  }
  S.force(null); window.__manual = false; return out;
}
// انزلاق القدم الثابتة عند سرعات واتجاهات مختلفة (سم لكل متر)
export async function runFeet() {
  const S = window.__sim, { makePerson } = await import('./people.js'), out = [], v = new S.THREE.Vector3();
  for (const [n, sp, a] of [['walk', 1.2, 0], ['run', 3.2, 0], ['back', 1.2, Math.PI], ['strafe', 1.2, Math.PI / 2]]) {
    const p = makePerson(), dt = 1 / 72; p.walk = sp; let slip = 0, dist = 0, low = 9, prev = {};
    for (let i = 0; i < 500; i++) { p.root.position.x += Math.sin(a) * sp * dt; p.root.position.z += Math.cos(a) * sp * dt; p.update(dt); p.root.updateMatrixWorld(true); if (i < 150) continue; dist += sp * dt; for (const k of ['anR', 'anL']) { p.J[k].getWorldPosition(v); low = Math.min(low, v.y); if (prev[k] && v.y < .1 && prev[k].y < .1) slip += Math.hypot(v.x - prev[k].x, v.z - prev[k].z); prev[k] = v.clone(); } }
    out.push(`${n}: slip ${(slip / dist * 100).toFixed(1)}cm/m lowAnkle ${low.toFixed(3)}`); p.dispose();
  }
  return out;
}

// يلف كل الاختبارات: هل لكل تعليمة ملف صوت؟ وهل يمر أي مسار عبر جدار؟
export async function watchGuide(run) {
  const S = window.__sim, map = await (await fetch('voice/index.json')).json(), titles = new Set(), bad = new Set(), tick = S.tick, step = S.voice.step; let paths = 0, n = 0, maxMs = 0, ms = 0;
  S.voice.step = k => titles.add(k); S.hook = dt => { const t = performance.now(); tick(dt); ms += performance.now() - t; const g = S.state === 'play' && S.run?.guide?.(); if (g && ++n % 5 === 0 && g.to && !g.kind) { const P = S.guide.state.plan; if (P) { paths++; for (const q of P.d.slice(2)) if (!S.guide.free(q.x, q.z, .2)) { bad.add(`${S.score.id}: ${g.title} @${q.x.toFixed(1)},${q.z.toFixed(1)}`); break; } const e = P.d.at(-1); if (Math.hypot(e.x - g.to.x, e.z - g.to.z) > 1.2 && P.g === g.title) bad.add(`${S.score.id}: لم يصل ${g.title}`); } } };
  S.tick = S.hook; try { const out = await run(); return { out, noVoice: [...titles].filter(t => !map[t]), titles: titles.size, paths, bad: [...bad] }; } finally { S.tick = tick; S.voice.step = step; }
}
// متدرب آلي يتبع الأسهم فقط: هل توصله إلى كل هدف؟
export async function followGuide() {
  const S = window.__sim, out = [], dt = .05; window.__manual = true; const go = (max, stop) => { for (let t = 0; t < max; t += dt) { if (stop()) return +t.toFixed(1); const d = S.guide.arrowDir?.(); for (const k in S.keys) S.keys[k] = false; if (d != null) { S.player.look.yaw = d - S.rig.rotation.y; S.keys.KeyW = true; } S.tick(dt); } return null; };
  const has = re => S.cmd.options.some(o => re.test(o.t)), T = (n, id, v, max, stop) => { try { S.force(v); S.start(id); S.tick(dt); const r = go(max, () => stop(S.run)); out.push(`${r != null ? 'PASS' : 'FAIL'} ${n} ${r ?? ''}s`); } catch (e) { out.push(`FAIL ${n} ${e.message}`); } for (const k in S.keys) S.keys[k] = false; };
  T('traffic', 'traffic', 'calm', 15, () => has(/السلام/)); T('burglary cover', 'burglary', 'gun', 15, r => r.guide()?.n === 2);
  T('search 4 points + door', 'sea-search', 'stowaway', 90, r => { if (r.debug.phase === 'search' && S.cmd.options.length) S.choose(S.cmd, 1); return r.debug.phase === 'call'; });
  S.force(null); window.__manual = false; return out;
}
