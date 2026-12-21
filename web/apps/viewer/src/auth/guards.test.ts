import type { Me } from '@rdesk/api-client';
import { describe, expect, it } from 'vitest';
import { landing } from './guards.tsx';

function me(over: Partial<Me['user']> = {}): Me {
  return {
    user: { id: 'u', username: 'alice', email: null, is_platform_admin: false, must_change_password: false, ...over },
    org: { id: 'o', name: 'alice' },
  };
}

describe('landing', () => {
  it('sends a regular user to the devices', () => {
    expect(landing(me())).toBe('/devices');
  });
  it('sends the platform administrator to account management', () => {
    expect(landing(me({ is_platform_admin: true }))).toBe('/admin');
  });
  it('puts a pending password change first, for everyone', () => {
    expect(landing(me({ must_change_password: true }))).toBe('/change-password');
    expect(landing(me({ must_change_password: true, is_platform_admin: true }))).toBe('/change-password');
  });
});
