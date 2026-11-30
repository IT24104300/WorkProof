import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import type { Router } from 'express';
import { describe, expect, it } from 'vitest';
import { parse } from 'yaml';
import { ERROR_CODES } from './common/errors/app-error';
import { MOUNTED } from './routes';

interface Spec {
  openapi: string;
  paths: Record<string, Record<string, unknown>>;
  components: {
    schemas: { Error: { properties: { error: { properties: { code: { enum: string[] } } } } } };
  };
}

const spec = parse(
  readFileSync(fileURLToPath(new URL('../../../docs/openapi.yaml', import.meta.url)), 'utf8'),
) as Spec;

/** "METHOD /path" for every route on a module router, with its mount prefix. */
function routesOf(prefix: string, router: Router): string[] {
  type Layer = { route?: { path: string; methods: Record<string, boolean> } };
  return (router.stack as Layer[]).flatMap((layer) => {
    if (!layer.route) return [];
    const path = `${prefix}${layer.route.path}`.replace(/(.)\/$/, '$1');
    return Object.keys(layer.route.methods).map((m) => `${m.toUpperCase()} ${path}`);
  });
}

describe('OpenAPI document (spec §13)', () => {
  it('is OpenAPI 3.1', () => {
    expect(spec.openapi).toMatch(/^3\.1\./);
  });

  it('documents every mounted route', () => {
    const documented = new Set(
      Object.entries(spec.paths).flatMap(([path, ops]) =>
        Object.keys(ops).map((m) => `${m.toUpperCase()} ${path.replace(/\{(\w+)\}/g, ':$1')}`),
      ),
    );
    const mounted = Object.entries(MOUNTED).flatMap(([prefix, router]) => routesOf(prefix, router));
    expect(mounted.length).toBeGreaterThan(0);
    expect(mounted.filter((r) => !documented.has(r))).toEqual([]);
  });

  it('lists exactly the error codes the API can return', () => {
    expect([...spec.components.schemas.Error.properties.error.properties.code.enum].sort()).toEqual(
      [...ERROR_CODES].sort(),
    );
  });
});
