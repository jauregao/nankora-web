import { loginUrl, logoutUrl, registerUrl } from './auth';

const at = (hostname: string) => ({ protocol: 'https:', hostname, port: '' });

describe('entrada pelo gateway', () => {
  it('no site principal, os endereços são caminhos', () => {
    expect(loginUrl(at('nankora.app'), '/painel')).toBe('/bff/login?returnUrl=/painel');
    expect(logoutUrl(at('nankora.app'), '/bff/logout?sid=1')).toBe('/bff/logout?sid=1');
  });

  it('na página do tatuador, vão ao site principal e voltam para ela', () => {
    const studio = at('ana.nankora.app');
    const back = 'https%3A//ana.nankora.app';

    expect(loginUrl(studio, '/meus-pedidos')).toBe(
      `https://nankora.app/bff/login?returnUrl=${back}/meus-pedidos`,
    );
    expect(registerUrl(studio, '/pedir/ana', 'a+b@x.com')).toBe(
      `https://nankora.app/bff/register?returnUrl=${back}/pedir/ana&login_hint=a%2Bb%40x.com`,
    );
    expect(logoutUrl(studio, '/bff/logout?sid=1')).toBe(
      `https://nankora.app/bff/logout?sid=1&returnUrl=${back}/`,
    );
  });
});
