import { randomUUID } from 'node:crypto';
import type { Database } from '../../../shared/database.ts';
import { AppError } from '../../../shared/errors.ts';
import type { BrandDetails, TemplateDefinition } from '../../catalog/index.ts';
import type { MediaRules, MediaUse } from '../../files/index.ts';
import { type Brand, fillMissing, MAX_BRANDS } from '../domain/brand.ts';
import type { BrandRepository } from '../infrastructure/brand-repository.ts';

export interface BrandBookDependencies {
  db: Database;
  brands: BrandRepository;
  mediaRules: MediaRules;
}

/** What a client repeats in every video, kept once. */
export class BrandBook {
  readonly #deps: BrandBookDependencies;

  constructor(deps: BrandBookDependencies) {
    this.#deps = deps;
  }

  list(clientId: string): Promise<Brand[]> {
    return this.#deps.brands.list(clientId);
  }

  /** The first brand becomes the default one. */
  async create(clientId: string, details: BrandDetails, isDefault = false): Promise<Brand> {
    const { db, brands } = this.#deps;
    await this.#checkMedia(clientId, details);
    return db.transaction(async (tx) => {
      const existing = await brands.lock(tx, clientId);
      if (existing.length >= MAX_BRANDS) throw new AppError('too_many_brands', `An account may have up to ${MAX_BRANDS} brands`);
      const brand = { id: randomUUID(), isDefault: isDefault || existing.length === 0, details };
      await brands.insert(tx, clientId, { ...brand, isDefault: false });
      if (brand.isDefault) await brands.setDefault(tx, clientId, brand.id);
      return brand;
    });
  }

  async replace(clientId: string, id: string, details: BrandDetails, isDefault = false): Promise<Brand> {
    const { db, brands } = this.#deps;
    await this.#checkMedia(clientId, details);
    return db.transaction(async (tx) => {
      const current = (await brands.lock(tx, clientId)).find((brand) => brand.id === id);
      if (!current) throw new AppError('not_found', 'Brand not found');
      const brand = { id, details, isDefault: current.isDefault || isDefault };
      await brands.update(tx, clientId, brand);
      if (brand.isDefault) await brands.setDefault(tx, clientId, id);
      return brand;
    });
  }

  /** When the default one goes, the oldest takes its place. */
  async delete(clientId: string, id: string): Promise<void> {
    const { db, brands } = this.#deps;
    await db.transaction(async (tx) => {
      const existing = await brands.lock(tx, clientId);
      const brand = existing.find((candidate) => candidate.id === id);
      if (!brand) throw new AppError('not_found', 'Brand not found');
      await brands.delete(tx, clientId, id);
      const next = existing.find((candidate) => candidate.id !== id);
      if (brand.isDefault && next) await brands.setDefault(tx, clientId, next.id);
    });
  }

  /** Reads the brands once, for a whole batch. The result fills in one request, or says that the brand does not exist. */
  async load(clientId: string): Promise<(brandId: string, template: TemplateDefinition, data: unknown) => { data: unknown } | undefined> {
    const existing = await this.list(clientId);
    return (brandId, template, data) => {
      const brand = existing.find(({ id, isDefault }) => (brandId === 'default' ? isDefault : id === brandId));
      if (!brand) return undefined;
      return { data: template.brand && typeof data === 'object' && data !== null ? fillMissing(data, template.brand(brand.details, data as Record<string, unknown>)) : data };
    };
  }

  async #checkMedia(clientId: string, { logoUrl, musicUrl }: BrandDetails): Promise<void> {
    const uses: (MediaUse & { path: string })[] = [
      ...(logoUrl ? [{ path: 'logoUrl', value: logoUrl, kind: 'image' as const }] : []), ...(musicUrl ? [{ path: 'musicUrl', value: musicUrl, kind: 'audio' as const }] : []),
    ];
    const problemOf = await this.#deps.mediaRules.load(clientId, uses);
    const errors = uses.flatMap((use) => {
      const message = problemOf(use);
      return message ? [{ path: use.path, message }] : [];
    });
    if (errors.length > 0) throw new AppError('validation_failed', 'Some fields are invalid', errors);
  }
}
