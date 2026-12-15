import {
  getPopcornBundle, getShellBundle, getShellFallbackSvgDataUri, isProceduralRigShell,
  isShellAssetPending, resolveCompanionSpriteFrame,
} from '../rpc_client.js';
import { renderProceduralVectorRig } from '../shimeji_catalog.js';
import { registerStripImage, releaseStripImage } from '../sprite_strip_stepper.js';
import { setCssVar } from './speech_and_badges.js';
import { spriteTransform } from '../sprite_orientation.js';

function hookColorToCss(colorArr) {
  if (!Array.isArray(colorArr) || colorArr.length < 3) return null;
  const maxVal = Math.max(Number(colorArr[0] || 0), Number(colorArr[1] || 0), Number(colorArr[2] || 0));
  const scale = maxVal <= 1.0 ? 255 : 1;
  const r = Math.max(0, Math.min(255, Math.round(Number(colorArr[0] || 0) * scale)));
  const g = Math.max(0, Math.min(255, Math.round(Number(colorArr[1] || 0) * scale)));
  const b = Math.max(0, Math.min(255, Math.round(Number(colorArr[2] || 0) * scale)));
  const rawA = colorArr.length >= 4 ? Number(colorArr[3]) : 0.52;
  const a = Number.isFinite(rawA) ? (rawA > 1.0 ? Math.min(1, rawA / 255) : Math.max(0.08, Math.min(1, rawA))) : 0.52;
  return `rgba(${r}, ${g}, ${b}, ${a.toFixed(2)})`;
}

// Native motion can change light and shadow even when the pose is unchanged.
function updateIntensity(node, comp, sleeping, lightAllowed, force = false) {
  if (lightAllowed && (force || node.lastAura !== comp.aura_intensity)) {
    const aura = Math.max(0.14, Math.min(1, (comp.aura_intensity || 0.55) + node.auraBoost));
    node.aura.style.opacity = String(sleeping ? Math.min(0.28, aura * 0.4) : aura);
    node.floorPool.style.opacity = String(sleeping ? 0.11 : Math.min(0.95, aura * 0.9));
    node.lastAura = comp.aura_intensity;
  }
  if (force || node.lastShadow !== comp.contact_shadow_opacity) {
    const shadow = Math.max(0.15, Math.min(0.88, comp.contact_shadow_opacity ?? 0.52));
    node.shadow.style.opacity = String(shadow);
    node.shadowPenumbra.style.opacity = String(Math.max(0.1, shadow * 0.62));
    node.lastShadow = comp.contact_shadow_opacity;
  }
}

export function updateActorVisuals(node, comp, rect, animSec, shellLightAllowed, showBbox, popcornActive) {
  const { left: px, top: py, actorPx, effScale } = rect;
  const last = node.lastRect;
  if (!last || last.left !== px || last.top !== py) {
    node.root.style.transform = 'translate3d(' + px + 'px,' + py + 'px,0)';
  }
  if (!last || last.actorPx !== actorPx) {
    node.root.style.width = node.root.style.height = actorPx + 'px';
    const uiScale = Math.max(0.92, Math.min(1.24, Math.pow(Math.max(18, actorPx) / 60, 0.24)));
    const notifScale = Math.max(0.86, Math.min(1.44, Math.pow(Math.max(18, actorPx) / 60, 0.38)));
    setCssVar(node.root, '--ui-scale-live', uiScale.toFixed(3));
    setCssVar(node.root, '--notif-scale-live', notifScale.toFixed(3));
  }
  if (rect.shadowOffset !== last?.shadowOffset) {
    // Keep the contact light on the floor while the actor climbs or jumps.
    const drop = rect.shadowOffset ? '0 ' + rect.shadowOffset + 'px' : '';
    node.shadow.style.translate = drop;
    node.shadowPenumbra.style.translate = drop;
    node.floorPool.style.translate = drop;
  }
  node.lastRect = rect;
  const bundle = getShellBundle(comp.shell_id);
  const popcorn = getPopcornBundle();
  const isSleepingNow = Number(comp.locomotion_state) === 9 || Boolean(comp.is_snoozed);
  const inputs = [
    bundle, popcorn, comp.shell_id, comp.active_action, comp.locomotion_state, comp.is_dragging,
    comp.facing_left, comp.scale_x, comp.scale_y, comp.size_scale, effScale, comp.rotation,
    isSleepingNow, shellLightAllowed,
    showBbox, popcornActive, node.sprite.dataset.isFallback,
  ];
  if (node.artInputs && inputs.every((v, i) => v === node.artInputs[i])) {
    updateIntensity(node, comp, isSleepingNow, shellLightAllowed);
    return;
  }
  node.artInputs = null;
  node.root.classList.toggle('is-sleeping', isSleepingNow);
  const isRig = isProceduralRigShell(comp.shell_id);
  const baseSnapScale = (comp.size_scale != null && comp.size_scale > 0.001)
    ? comp.size_scale
    : ((effScale > 0.001) ? effScale : 0.50);
  const impulseX = (comp.scale_x != null && Number.isFinite(comp.scale_x))
    ? (comp.scale_x / baseSnapScale)
    : 1.0;
  const impulseY = (comp.scale_y != null && Number.isFinite(comp.scale_y))
    ? (comp.scale_y / baseSnapScale)
    : 1.0;

  const { url: targetSrc, descriptor, isStrip24Fps, timeIndependent, includesPopcorn } = resolveCompanionSpriteFrame(comp.shell_id, comp, animSec);
  const rotDeg = (comp.rotation != null && Number.isFinite(comp.rotation))
    ? (comp.rotation * (180 / Math.PI))
    : 0;

  if (!isRig && !bundle && isShellAssetPending(comp.shell_id)) {
    // Keep the current art during a refresh. A new actor gets a placeholder.
    if (!node.sprite.dataset.srcKey) {
      node.rigCanvas.style.display = 'none';
      node.sprite.style.display = 'block';
      node.sprite.dataset.srcKey = 'pending';
      node.sprite.src = getShellFallbackSvgDataUri(comp.shell_id);
    }
  } else if (isRig) {
    releaseStripImage(node.sprite);
    node.sprite.style.display = 'none';
    node.rigCanvas.style.display = 'block';
    node.rigCanvas.style.transform = Math.abs(rotDeg) > 0.05
      ? `rotate(${rotDeg.toFixed(2)}deg) scale(${Math.abs(impulseX).toFixed(3)}, ${impulseY.toFixed(3)})`
      : `scale(${Math.abs(impulseX).toFixed(3)}, ${impulseY.toFixed(3)})`;
    renderProceduralVectorRig(
      node.rigCanvas,
      comp.shell_id,
      descriptor.key,
      animSec,
      Boolean(comp.facing_left),
      bundle?.rig_manifest || null
    );
  } else {
    node.rigCanvas.style.display = 'none';
    node.sprite.style.display = 'block';
    Object.assign(node.sprite.style, spriteTransform(
      bundle?.folder_name || comp.shell_id, descriptor.key, targetSrc,
      comp.facing_left, impulseX, impulseY, rotDeg
    ));
    const requestedKey = isStrip24Fps ? `strip:${targetSrc}` : targetSrc;
    const isSrcKeyChanged = node.sprite.dataset.srcKey !== requestedKey;
    if (isSrcKeyChanged) {
      node.sprite.dataset.isFallback = 'false';
    }

    const isFallbackSvg = !isSrcKeyChanged && (
      node.sprite.dataset.isFallback === 'true' ||
      String(node.sprite.src || '').startsWith('data:image/svg+xml')
    );
    const effectiveStrip24Fps = isStrip24Fps && !isFallbackSvg;

    node.sprite.classList.toggle('sprite-strip-24fps', Boolean(effectiveStrip24Fps));
    if (effectiveStrip24Fps) {
      if (node.sprite.dataset.srcKey !== `strip:${targetSrc}`) {
        const wasStrip = Boolean(node.sprite.dataset.srcKey && node.sprite.dataset.srcKey.startsWith('strip:'));
        node.sprite.dataset.srcKey = `strip:${targetSrc}`;
        node.sprite.dataset.stripUrl = targetSrc;
        node.sprite.dataset.isFallback = 'false';
        node.sprite.style.backgroundImage = 'none';
        node.sprite.src = targetSrc;
        if (wasStrip) {
          node.sprite.classList.toggle('sprite-strip-24fps-alt');
        } else {
          node.sprite.classList.remove('sprite-strip-24fps-alt');
        }
      }
      registerStripImage(node.sprite);
    } else {
      releaseStripImage(node.sprite);
      node.sprite.classList.remove('sprite-strip-24fps', 'sprite-strip-24fps-alt');
      if (!isFallbackSvg) {
        node.sprite.style.backgroundImage = 'none';
        if (node.sprite.dataset.srcKey !== targetSrc) {
          node.sprite.dataset.srcKey = targetSrc;
          node.sprite.dataset.isFallback = 'false';
          node.sprite.src = targetSrc;
        }
      }
    }
  }

  const showPopcornProp = !isSleepingNow && !includesPopcorn && (descriptor.isPopcorn || popcornActive);
  node.propOverlay.style.display = showPopcornProp ? 'grid' : 'none';

  const actLower = String(comp.active_action || '').toLowerCase();
  const popcornHook = showPopcornProp ? popcorn?.visual_hook : null;
  const customHook =
    popcornHook ||
    bundle?.visual_hooks?.[actLower] ||
    bundle?.visual_hooks?.[descriptor.key] ||
    bundle?.visual_hooks?.default ||
    null;

  if (shellLightAllowed) {
    let hookAuraBoost = descriptor.auraBoost || 0;
    if (customHook && typeof customHook.aura_state === 'string') {
      const auraStateLower = customHook.aura_state.toLowerCase();
      if (auraStateLower.includes('supercharged') || auraStateLower.includes('alert') || auraStateLower.includes('excited')) {
        hookAuraBoost += 0.28;
      } else if (auraStateLower.includes('charged') || auraStateLower.includes('focus') || auraStateLower.includes('social')) {
        hookAuraBoost += 0.18;
      } else if (auraStateLower.includes('glow')) {
        hookAuraBoost += 0.1;
      }
    }
    node.auraBoost = hookAuraBoost;
    node.aura.style.display = 'block';
    node.floorPool.style.display = 'block';
    node.motes.style.display = isSleepingNow ? 'none' : 'block';
    const customCssColor = customHook ? hookColorToCss(customHook.aura_color_override) : null;
    const effectiveAuraColor = customCssColor || descriptor.auraColor || null;
    if (effectiveAuraColor) {
      node.aura.style.background = `radial-gradient(circle, ${effectiveAuraColor} 0%, transparent 74%)`;
      node.floorPool.style.background = `radial-gradient(ellipse at center, ${effectiveAuraColor} 0%, transparent 78%)`;
    } else {
      node.aura.style.background = '';
      node.floorPool.style.background = '';
    }
  } else {
    node.aura.style.display = 'none';
    node.floorPool.style.display = 'none';
    node.motes.style.display = 'none';
  }

  const hookShadowScale = customHook && Number.isFinite(Number(customHook.contact_shadow_scale))
    ? Number(customHook.contact_shadow_scale)
    : (descriptor.shadowScale || 1.0);
  updateIntensity(node, comp, isSleepingNow, shellLightAllowed, true);
  node.shadow.style.transform = `scaleX(${hookShadowScale.toFixed(2)})`;
  node.shadowPenumbra.style.transform = `scaleX(${(hookShadowScale * 1.18).toFixed(2)})`;

  node.bbox.style.display = showBbox ? 'block' : 'none';
  node.foveatedWrap.style.display = showBbox ? 'block' : 'none';

  // Classic poses, including sparse maps with animated fallbacks, and canvas
  // rigs are time-dependent. Their frame selection must run on every tick.
  if (!isRig && timeIndependent) node.artInputs = inputs;
}
