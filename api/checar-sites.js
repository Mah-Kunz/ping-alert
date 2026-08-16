const { createClient } = require('@supabase/supabase-js');

module.exports = async (req, res) => {
    const URL_PROJETO = process.env.SUPABASE_URL;
    const CHAVE_SECRETA = process.env.SUPABASE_SERVICE_ROLE_KEY;

    if (!URL_PROJETO || !CHAVE_SECRETA) {
        return res.status(500).json({ erro: 'Faltam variáveis.' });
    }

    const supabaseAdmin = createClient(URL_PROJETO, CHAVE_SECRETA);

    try {
        const { data: sites } = await supabaseAdmin.from('sites_monitorados').select('*');
        const resultados = [];

        for (const site of sites) {
            let statusAtualizado = 'offline';
            let tempoResposta = 0;
            const tempoInicio = Date.now(); // ⏱️ Dispara o cronômetro

            try {
                const controlador = new AbortController();
                const timeoutId = setTimeout(() => controlador.abort(), 10000);

                const resposta = await fetch(site.endereco_url, { signal: controlador.signal });
                clearTimeout(timeoutId);

                if (resposta.ok) {
                    statusAtualizado = 'online';
                    tempoResposta = Date.now() - tempoInicio; // ⏱️ Para o cronômetro e calcula a diferença
                }
            } catch (erro) {
                console.log(`Erro ao acessar ${site.endereco_url}`);
            }

            // 1. Atualiza o status atual do site
            await supabaseAdmin.from('sites_monitorados').update({
                status_atual: statusAtualizado,
                ultima_checagem: new Date().toISOString()
            }).eq('id', site.id);

            // 2. Salva o histórico para o nosso futuro Gráfico!
            await supabaseAdmin.from('historico_logs').insert([{
                site_id: site.id,
                status: statusAtualizado,
                tempo_resposta_ms: tempoResposta
            }]);

            resultados.push({ site: site.nome_do_site, status: statusAtualizado, latencia: `${tempoResposta}ms` });
        }

        return res.status(200).json({ mensagem: 'Checagem com histórico salva!', resultados });

    } catch (erroGeral) {
        return res.status(500).json({ erro: 'Falha no servidor', detalhes: erroGeral.message });
    }
};