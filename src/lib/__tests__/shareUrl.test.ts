import { describe, expect, it } from 'vitest';
import { ALL_MODELS } from '../../data/models';
import { HARDWARE_PRESETS } from '../hardwarePresets';
import { buildCompareShareUrl, buildStackShareUrl, parseShareParams } from '../shareUrl';

const slugs = ALL_MODELS.slice(0, 10).map((m) => m.slug);
const hw = HARDWARE_PRESETS[0].id;

describe('shareUrl', () => {
  it('parses valid stack, ui and hw', () => {
    const r = parseShareParams(`#/?stack=${slugs[0]},${slugs[1]}&ui=lm-studio&hw=${hw}`);
    expect(r.stackSlugs).toEqual([slugs[0], slugs[1]]);
    expect(r.interfaceId).toBe('lm-studio');
    expect(r.hardwareId).toBe(hw);
  });

  it('drops bogus slugs, ui and hw and dedupes', () => {
    const r = parseShareParams(`#/?stack=nope,${slugs[0]},${slugs[0]}&ui=bogus&hw=zzz`);
    expect(r.stackSlugs).toEqual([slugs[0]]);
    expect(r.interfaceId).toBeUndefined();
    expect(r.hardwareId).toBeUndefined();
  });

  it('caps stack at 8 and compare at 4', () => {
    expect(parseShareParams(`#/?stack=${slugs.join(',')}`).stackSlugs).toHaveLength(8);
    expect(parseShareParams(`#/compare?models=${slugs.join(',')}`).compareSlugs).toHaveLength(4);
  });

  it('handles empty and query-less hashes', () => {
    expect(parseShareParams('')).toEqual({});
    expect(parseShareParams('#/library')).toEqual({});
    expect(parseShareParams('#/?stack=')).toEqual({});
  });

  it('builds stack url and omits custom hw', () => {
    const withHw = buildStackShareUrl([slugs[0], slugs[1]], 'open-webui', hw);
    expect(withHw).toContain(`#/?stack=${slugs[0]},${slugs[1]}&ui=open-webui&hw=${hw}`);
    const custom = buildStackShareUrl([slugs[0]], 'open-webui', 'custom');
    expect(custom).not.toContain('hw=');
  });

  it('builds compare url and round-trips', () => {
    const url = buildCompareShareUrl([slugs[0], slugs[1]]);
    expect(url).toContain(`#/compare?models=${slugs[0]},${slugs[1]}`);
    expect(parseShareParams(url.slice(url.indexOf('#'))).compareSlugs).toEqual([slugs[0], slugs[1]]);
  });
});
