/** Lado do navegador: quando a API responde 401, a sessão acabou e o app volta para o login. */

let redirecionando = false;

export function indoParaLogin() {
  return redirecionando;
}

export function irParaLogin() {
  redirecionando = true; // o aviso de "sair da página" não deve aparecer nesse caso
  // Recarga completa de propósito: descarta o estado da página e passa de novo pelo proxy.
  // eslint-disable-next-line @next/next/no-location-assign-relative-destination
  window.location.assign("/login?expirou=1");
}
