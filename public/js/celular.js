// Notificações neste celular: descobre se dá para ligar, liga, testa e desliga.
const CHAVE = 'obra.push-chave', CONFERIDO = 'obra.push-conferido';
const hoje = () => new Date().toDateString();
const iphone = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const instalado = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
const bytes = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));

// Tira o número do ícone: as notificações já foram vistas.
export async function zerarNumero() {
  try {
    await caches.delete('nao-vistas');
    await navigator.clearAppBadge?.();
  } catch { /* celular sem número no ícone */ }
}

export function criarCelular(pedir) {
  const inscricao = async () => (await navigator.serviceWorker.getRegistration())?.pushManager.getSubscription();

  return {
    // ligado, desligado, bloqueado, instalar (iPhone fora da Tela de Início), antigo (iPhone sem atualizar) ou semSuporte
    async situacao() {
      if (iphone && !instalado()) return 'instalar';
      if (!('serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window)) return iphone ? 'antigo' : 'semSuporte';
      if (Notification.permission === 'denied') return 'bloqueado';
      const i = Notification.permission === 'granted' && await inscricao();
      if (!i) return 'desligado';
      // Sem internet confia no que o celular diz.
      // Pergunta ao servidor uma vez por dia, para não gastar o plano grátis.
      if (localStorage.getItem(CONFERIDO) === hoje()) return 'ligado';
      try {
        if (!(await pedir({ acao: 'ver', endpoint: i.endpoint })).ligado) return 'desligado';
        localStorage.setItem(CONFERIDO, hoje());
      } catch { /* fica como o celular diz */ }
      return 'ligado';
    },

    async ligar() {
      // O pedido de permissão vem primeiro: o iPhone só aceita logo depois do toque.
      if (await Notification.requestPermission() !== 'granted') throw new Error('O celular não deixou. Toque em Permitir quando ele perguntar.');
      const { chave } = await pedir({ acao: 'ver' });
      const { pushManager } = await navigator.serviceWorker.ready;
      let i = await pushManager.getSubscription();
      // Inscrição feita com outra chave não recebe nada: refaz.
      if (i && localStorage.getItem(CHAVE) !== chave) { await i.unsubscribe(); i = null; }
      try {
        i ||= await pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: bytes(chave) });
      } catch { throw new Error('O celular não conseguiu ligar os avisos. Confira a internet e tente de novo.'); }
      localStorage.setItem(CHAVE, chave);
      await pedir({ acao: 'ligar', ...i.toJSON() });
    },

    async testar() { await pedir({ acao: 'testar', endpoint: (await inscricao())?.endpoint }); },

    async desligar() {
      const i = await inscricao();
      if (!i) return;
      localStorage.removeItem(CONFERIDO);
      await pedir({ acao: 'desligar', endpoint: i.endpoint });
      await i.unsubscribe();
    },
  };
}
