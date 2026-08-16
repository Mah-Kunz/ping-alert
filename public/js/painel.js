// public/js/painel.js

// 1. Verifica se o usuário está logado
async function verificarSessao() {
    const { data: { session } } = await clienteSupabase.auth.getSession();

    if (!session) {
        // Se não tiver sessão ativa, chuta de volta para o login
        window.location.href = 'index.html';
        return null;
    }

    const usuario = session.user;
    document.getElementById('saudacao-usuario').innerText = `Logado como: ${usuario.email}`;
    return usuario;
}

// 2. Busca os sites e os históricos para gerar os Gráficos
async function carregarSites() {
    // Busca os sites
    const { data: sites, error: erroSites } = await clienteSupabase
        .from('sites_monitorados')
        .select('*')
        .order('criado_em', { ascending: false });

    // Busca os históricos
    const { data: logs, error: erroLogs } = await clienteSupabase
        .from('historico_logs')
        .select('*')
        .order('criado_em', { ascending: true }); // Crescente para o gráfico (da esquerda p/ direita)

    const containerLista = document.getElementById('lista-de-sites');

    if (erroSites) {
        console.error("Erro ao buscar sites:", erroSites);
        containerLista.innerHTML = '<p class="mensagem-vazia" style="color: #ef4444;">Erro ao carregar os dados.</p>';
        return;
    }

    if (sites.length === 0) {
        containerLista.innerHTML = '<p class="mensagem-vazia">Nenhum site cadastrado ainda. Clique em "Adicionar Site" para começar.</p>';
        return;
    }

    containerLista.innerHTML = ''; // Limpa a tela

    sites.forEach(site => {
        // Filtra apenas os logs deste site específico
        const siteLogs = logs ? logs.filter(log => log.site_id === site.id) : [];

        // --- MATEMÁTICA DAS MÉTRICAS ---
        const totalChecks = siteLogs.length;
        const onlineChecks = siteLogs.filter(log => log.status === 'online').length;

        // Calcula Uptime (Se não tiver checagens, assume 100%)
        const uptime = totalChecks > 0 ? ((onlineChecks / totalChecks) * 100).toFixed(2) : '100.00';

        // Calcula Latência Média
        const latencias = siteLogs.filter(log => log.status === 'online').map(log => log.tempo_resposta_ms);
        let latenciaMedia = 0;
        if (latencias.length > 0) {
            const soma = latencias.reduce((a, b) => a + b, 0);
            latenciaMedia = Math.round(soma / latencias.length);
        }

        // --- RENDERIZAÇÃO DO HTML DO CARTÃO ---
        const cartao = document.createElement('div');
        cartao.className = 'cartao-site';

        let classeStatus = site.status_atual === 'online' ? 'status-online' :
            (site.status_atual === 'offline' ? 'status-offline' : 'status-pendente');

        cartao.innerHTML = `
            <div class="cabecalho-site">
                <div>
                    <h4>${site.nome_do_site}</h4>
                    <a href="${site.endereco_url}" target="_blank" style="color: #a1a1aa; font-size: 13px; text-decoration: none;">${site.endereco_url}</a>
                </div>
                <span class="status-badge ${classeStatus}">${site.status_atual}</span>
            </div>
            
            <div class="metricas-site">
                <div class="metrica">
                    <span class="metrica-titulo">Uptime (24h)</span>
                    <span class="metrica-valor">${uptime}%</span>
                </div>
                <div class="metrica">
                    <span class="metrica-titulo">Latência Média</span>
                    <span class="metrica-valor">${latenciaMedia} ms</span>
                </div>
            </div>

            <div class="grafico-container">
                <canvas id="grafico-${site.id}"></canvas>
            </div>
        `;

        containerLista.appendChild(cartao);

        // --- DESENHA O GRÁFICO (Chart.js) ---
        // Pegamos as últimas 20 checagens para o gráfico não ficar espremido
        const ultimosLogs = siteLogs.slice(-20);

        const labelsEixoX = ultimosLogs.map(log => {
            const data = new Date(log.criado_em);
            return data.getHours() + ':' + data.getMinutes().toString().padStart(2, '0');
        });

        const dadosEixoY = ultimosLogs.map(log => log.tempo_resposta_ms);

        const ctx = document.getElementById(`grafico-${site.id}`).getContext('2d');
        new Chart(ctx, {
            type: 'line',
            data: {
                labels: labelsEixoX,
                datasets: [{
                    label: 'Latência (ms)',
                    data: dadosEixoY,
                    borderColor: '#4ade80', // Linha verde Neon
                    backgroundColor: 'rgba(74, 222, 128, 0.1)', // Fundo verde transparente
                    borderWidth: 2,
                    pointRadius: 3,
                    fill: true,
                    tension: 0.4 // Deixa as linhas do gráfico curvadas e modernas
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: { legend: { display: false } }, // Esconde a legenda
                scales: {
                    y: { beginAtZero: true, grid: { color: '#27272a' } }, // Linhas de fundo escuras
                    x: { grid: { display: false } }
                }
            }
        });
    });
}

// 3. Função de Logout
document.getElementById('botao-sair').addEventListener('click', async () => {
    await clienteSupabase.auth.signOut();
    window.location.href = 'index.html';
});

// Inicializa o painel quando a página carregar
async function iniciarPainel() {
    const usuario = await verificarSessao();
    if (usuario) {
        await carregarSites();
    }
}

iniciarPainel();

// 4. Lógica do Modal
const modal = document.getElementById('modal-novo-site');
const botaoNovo = document.getElementById('botao-novo-site');
const botaoCancelar = document.getElementById('botao-cancelar');
const formNovoSite = document.getElementById('formulario-novo-site');

botaoNovo.addEventListener('click', () => {
    modal.classList.remove('escondido');
});

botaoCancelar.addEventListener('click', () => {
    modal.classList.add('escondido');
    formNovoSite.reset();
});

// 5. Salvar Novo Site no Banco
formNovoSite.addEventListener('submit', async (evento) => {
    evento.preventDefault();

    const botaoSalvar = document.getElementById('botao-salvar-site');
    botaoSalvar.innerText = 'Salvando...';
    botaoSalvar.disabled = true;

    const nome = document.getElementById('nome-site').value;
    const url = document.getElementById('url-site').value;

    // Pega o ID do usuário que está logado
    const { data: { session } } = await clienteSupabase.auth.getSession();

    // Insere no Supabase
    const { error } = await clienteSupabase
        .from('sites_monitorados')
        .insert([
            {
                usuario_id: session.user.id,
                nome_do_site: nome,
                endereco_url: url
            }
        ]);

    if (error) {
        alert('Erro ao salvar: ' + error.message);
    } else {
        modal.classList.add('escondido');
        formNovoSite.reset();
        await carregarSites(); // Recarrega a lista para mostrar o site novo
    }

    botaoSalvar.innerText = 'Salvar Site';
    botaoSalvar.disabled = false;
});