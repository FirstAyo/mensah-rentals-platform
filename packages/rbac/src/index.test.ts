import { describe, expect, it } from 'vitest';
import {
  ALL_PERMISSION_KEYS,
  DEFAULT_ROLE_PERMISSION_KEYS,
  PERMISSION_CATALOGUE,
  SYSTEM_ROLES,
} from './index';

describe('RBAC catalogue', () => {
  it('contains unique permission keys and system role names', () => {
    expect(new Set(ALL_PERMISSION_KEYS).size).toBe(ALL_PERMISSION_KEYS.length);
    expect(new Set(SYSTEM_ROLES.map(({ name }) => name)).size).toBe(
      SYSTEM_ROLES.length,
    );
    expect(PERMISSION_CATALOGUE).toHaveLength(112);
    expect(SYSTEM_ROLES).toHaveLength(5);
  });
  it('grants SUPER_ADMIN every seeded permission', () => {
    expect(DEFAULT_ROLE_PERMISSION_KEYS.SUPER_ADMIN).toEqual(
      ALL_PERMISSION_KEYS,
    );
  });
  it('keeps confidential and owner permissions out of EDITOR', () => {
    expect(DEFAULT_ROLE_PERMISSION_KEYS.EDITOR).not.toContain(
      'inventory.quantity.view',
    );
    expect(DEFAULT_ROLE_PERMISSION_KEYS.EDITOR).not.toContain(
      'role.manage_permissions',
    );
    expect(DEFAULT_ROLE_PERMISSION_KEYS.EDITOR).not.toContain(
      'category.delete',
    );
    expect(DEFAULT_ROLE_PERMISSION_KEYS.EDITOR).not.toContain('product.delete');
    expect(DEFAULT_ROLE_PERMISSION_KEYS.ADMIN).toContain('category.delete');
    expect(DEFAULT_ROLE_PERMISSION_KEYS.ADMIN).toContain('product.delete');
  });
  it('keeps role management out of SALES_PERSON', () => {
    expect(DEFAULT_ROLE_PERMISSION_KEYS.SALES_PERSON).not.toContain(
      'user.role.manage',
    );
    expect(DEFAULT_ROLE_PERMISSION_KEYS.SALES_PERSON).not.toContain(
      'role.manage_permissions',
    );
    expect(DEFAULT_ROLE_PERMISSION_KEYS.SALES_PERSON).not.toContain(
      'inventory.reservation.view',
    );
  });

  it('seeds fulfilment authority without granting checkout to sales or editor roles', () => {
    expect(DEFAULT_ROLE_PERMISSION_KEYS.ADMIN).toContain('fulfilment.checkout');
    expect(DEFAULT_ROLE_PERMISSION_KEYS.SALES_PERSON).toContain(
      'fulfilment.view',
    );
    expect(DEFAULT_ROLE_PERMISSION_KEYS.SALES_PERSON).not.toContain(
      'fulfilment.checkout',
    );
    expect(DEFAULT_ROLE_PERMISSION_KEYS.EDITOR).not.toContain(
      'fulfilment.view',
    );
  });
  it('keeps owner-only role management out of ADMIN', () => {
    expect(DEFAULT_ROLE_PERMISSION_KEYS.ADMIN).not.toContain(
      'role.super_admin.manage',
    );
    expect(DEFAULT_ROLE_PERMISSION_KEYS.ADMIN).toContain('user.role.manage');
  });

  it('keeps commercial, export, and stock-change permissions out of warehouse Staff', () => {
    expect(DEFAULT_ROLE_PERMISSION_KEYS.STAFF).toContain('maintenance.view');
    expect(DEFAULT_ROLE_PERMISSION_KEYS.STAFF).toContain('inspection.perform');
    for (const key of [
      'product.pricing.view',
      'inventory.export',
      'inventory.adjust',
      'order.view',
      'quote.view',
      'user.role.manage',
      'report.export',
      'fulfilment.checkout',
    ])
      expect(DEFAULT_ROLE_PERMISSION_KEYS.STAFF).not.toContain(key);
  });
  it('grants return authority by least privilege', () => {
    expect(DEFAULT_ROLE_PERMISSION_KEYS.ADMIN).toContain('return.complete');
    expect(DEFAULT_ROLE_PERMISSION_KEYS.ADMIN).toContain(
      'rental_issue.resolve',
    );
    expect(DEFAULT_ROLE_PERMISSION_KEYS.SALES_PERSON).toContain('return.view');
    expect(DEFAULT_ROLE_PERMISSION_KEYS.SALES_PERSON).not.toContain(
      'return.create',
    );
    expect(DEFAULT_ROLE_PERMISSION_KEYS.SALES_PERSON).not.toContain(
      'rental_issue.view',
    );
    expect(DEFAULT_ROLE_PERMISSION_KEYS.EDITOR).not.toContain('return.view');
  });
  it('grants maintenance operations only to administrative roles', () => {
    const maintenancePermissions = [
      'maintenance.view',
      'maintenance.create',
      'maintenance.assign',
      'maintenance.update',
      'maintenance.complete',
      'maintenance.cancel',
      'maintenance.note',
      'maintenance.inventory_transition',
      'inspection.view',
      'inspection.create',
      'inspection.perform',
      'inspection.cancel',
    ] as const;
    for (const permission of maintenancePermissions) {
      expect(DEFAULT_ROLE_PERMISSION_KEYS.ADMIN).toContain(permission);
      expect(DEFAULT_ROLE_PERMISSION_KEYS.SUPER_ADMIN).toContain(permission);
      expect(DEFAULT_ROLE_PERMISSION_KEYS.EDITOR).not.toContain(permission);
      expect(DEFAULT_ROLE_PERMISSION_KEYS.SALES_PERSON).not.toContain(
        permission,
      );
    }
  });
  it('keeps reporting, audit, observability, and backup status conservative', () => {
    const phase18Permissions = [
      'report.view',
      'report.export',
      'audit_log.view',
      'audit_log.export',
      'observability.view',
      'backup.view_status',
    ] as const;
    for (const permission of phase18Permissions) {
      expect(DEFAULT_ROLE_PERMISSION_KEYS.ADMIN).toContain(permission);
      expect(DEFAULT_ROLE_PERMISSION_KEYS.SUPER_ADMIN).toContain(permission);
      expect(DEFAULT_ROLE_PERMISSION_KEYS.EDITOR).not.toContain(permission);
      expect(DEFAULT_ROLE_PERMISSION_KEYS.SALES_PERSON).not.toContain(
        permission,
      );
    }
  });
  it('grants feature settings only to administrative roles', () => {
    for (const permission of [
      'feature_settings.view',
      'feature_settings.manage',
    ] as const) {
      expect(DEFAULT_ROLE_PERMISSION_KEYS.ADMIN).toContain(permission);
      expect(DEFAULT_ROLE_PERMISSION_KEYS.SUPER_ADMIN).toContain(permission);
      expect(DEFAULT_ROLE_PERMISSION_KEYS.EDITOR).not.toContain(permission);
      expect(DEFAULT_ROLE_PERMISSION_KEYS.SALES_PERSON).not.toContain(
        permission,
      );
    }
  });
  it('grants contact enquiry access to operational staff only', () => {
    for (const permission of [
      'contact_enquiry.view',
      'contact_enquiry.manage',
    ] as const) {
      expect(DEFAULT_ROLE_PERMISSION_KEYS.ADMIN).toContain(permission);
      expect(DEFAULT_ROLE_PERMISSION_KEYS.SALES_PERSON).toContain(permission);
      expect(DEFAULT_ROLE_PERMISSION_KEYS.SUPER_ADMIN).toContain(permission);
      expect(DEFAULT_ROLE_PERMISSION_KEYS.EDITOR).not.toContain(permission);
    }
  });
  it('grants homepage content authority without exposing it to sales', () => {
    for (const role of ['SUPER_ADMIN', 'ADMIN', 'EDITOR'] as const) {
      expect(DEFAULT_ROLE_PERMISSION_KEYS[role]).toContain('homepage.view');
      expect(DEFAULT_ROLE_PERMISSION_KEYS[role]).toContain('homepage.edit');
      expect(DEFAULT_ROLE_PERMISSION_KEYS[role]).toContain('homepage.publish');
      expect(DEFAULT_ROLE_PERMISSION_KEYS[role]).toContain(
        'homepage.media.manage',
      );
      expect(DEFAULT_ROLE_PERMISSION_KEYS[role]).toContain('homepage.preview');
    }
    expect(DEFAULT_ROLE_PERMISSION_KEYS.SALES_PERSON).not.toContain(
      'homepage.view',
    );
  });
  it('grants public page CMS authority to website editors without exposing it to sales', () => {
    for (const role of ['SUPER_ADMIN', 'ADMIN', 'EDITOR'] as const) {
      expect(DEFAULT_ROLE_PERMISSION_KEYS[role]).toContain('public_pages.view');
      expect(DEFAULT_ROLE_PERMISSION_KEYS[role]).toContain('public_pages.edit');
      expect(DEFAULT_ROLE_PERMISSION_KEYS[role]).toContain(
        'public_pages.publish',
      );
    }
    expect(DEFAULT_ROLE_PERMISSION_KEYS.SALES_PERSON).not.toContain(
      'public_pages.view',
    );
  });
  it('grants Gallery CMS authority to website editors without exposing it to sales', () => {
    for (const permission of [
      'gallery.view',
      'gallery.edit',
      'gallery.publish',
      'gallery.preview',
    ] as const) {
      expect(DEFAULT_ROLE_PERMISSION_KEYS.SUPER_ADMIN).toContain(permission);
      expect(DEFAULT_ROLE_PERMISSION_KEYS.ADMIN).toContain(permission);
      expect(DEFAULT_ROLE_PERMISSION_KEYS.EDITOR).toContain(permission);
      expect(DEFAULT_ROLE_PERMISSION_KEYS.SALES_PERSON).not.toContain(
        permission,
      );
    }
  });
  it('grants Cart enquiry operations to Admin and Sales without exposing them to Editor', () => {
    for (const permission of [
      'cart_enquiry.view',
      'cart_enquiry.manage',
    ] as const) {
      expect(DEFAULT_ROLE_PERMISSION_KEYS.SUPER_ADMIN).toContain(permission);
      expect(DEFAULT_ROLE_PERMISSION_KEYS.ADMIN).toContain(permission);
      expect(DEFAULT_ROLE_PERMISSION_KEYS.SALES_PERSON).toContain(permission);
      expect(DEFAULT_ROLE_PERMISSION_KEYS.EDITOR).not.toContain(permission);
    }
  });
});
