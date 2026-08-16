document.getElementById('formulario-login').addEventListener('submit', async (evento) => {
    evento.preventDefault(); // Evita que a página recarregue

    const email = document.getElementById('email').value;
    const senha = document.getElementById('senha').value;
    const botao = document.getElementById('botao-entrar');
    const mensagemErro = document.getElementById('mensagem-erro');

    // Feedback visual
    botao.innerText = 'Autenticando...';
    botao.disabled = true;
    mensagemErro.classList.add('escondido');

    // Tenta fazer o login no Supabase
    const { data, error } = await clienteSupabase.auth.signInWithPassword({
        email: email,
        password: senha
    });

    if (error) {
        mensagemErro.innerText = 'Erro: ' + error.message;
        mensagemErro.classList.remove('escondido');
        botao.innerText = 'Entrar no Painel';
        botao.disabled = false;
    } else {
        // Removemos o alert e enviamos o usuário para o painel
        window.location.href = 'painel.html';
    }
});