// Para achar essas chaves: Vá no painel do Supabase -> Settings (engrenagem) -> API
const URL_DO_PROJETO = 'https://ysrssgqvzudrtchwcrhz.supabase.co';
const CHAVE_PUBLICA = 'sb_publishable_0wu5YbWU0f_suf4ltcm3nw_9f0hUoyH';

// Inicializa o Supabase usando a biblioteca que importamos no HTML
const clienteSupabase = window.supabase.createClient(URL_DO_PROJETO, CHAVE_PUBLICA);