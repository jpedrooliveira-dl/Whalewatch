
const grid = document.getElementById('container-grid')
const connectionStatus = document.getElementById('connection-status')
const totalMemory = document.getElementById('total-memory')
const totalCpu = document.getElementById('total-cpu')
const sortButtons = document.querySelectorAll('.sort-button')
let ordenacao = { coluna: null, direcao: 'desc' }
let containeresAtuais = null

// Converte um valor com unidade do Docker (MiB, GiB...) para megabytes (MB).
// 1 MiB = 1.048576 MB, porque MiB usa 1024 e MB usa 1000.
function converteParaMb(valor, unidade) {
    const fatores = {
        B: 1,
        KiB: 1024,
        MiB: 1024 ** 2,
        GiB: 1024 ** 3,
        TiB: 1024 ** 4,
        kB: 1000,
        MB: 1000 ** 2,
        GB: 1000 ** 3,
        TB: 1000 ** 4
    }
    const fator = fatores[unidade]
    if (!fator) return null
    return (valor * fator) / 1000000
}

// Formata um valor só: mostra em MB e, ao passar de 1000 MB, troca para GB.
function formataValor(texto) {
    const encontrado = String(texto).trim().match(/^([\d.,]+)\s*([a-zA-Z]+)$/)
    if (!encontrado) return texto
    const mb = converteParaMb(parseFloat(encontrado[1].replace(',', '.')), encontrado[2])
    if (mb === null) return texto
    return mb >= 1000 ? `${(mb / 1000).toFixed(2)} GB` : `${mb.toFixed(1)} MB`
}

// Formata o texto inteiro da memória, que vem como "206.6MiB / 3.6GiB".
function formataMemoria(mem) {
    return String(mem).split('/').map(parte => formataValor(parte)).join(' / ')
}

function memoriaEmMb(mem) {
    const uso = String(mem || '').split('/')[0].trim()
    const encontrado = uso.match(/^([\d.,]+)\s*([a-zA-Z]+)$/)
    if (!encontrado) return null
    return converteParaMb(parseFloat(encontrado[1].replace(',', '.')), encontrado[2])
}

function cpuEmPercentual(cpu) {
    const encontrado = String(cpu || '').match(/[\d.,]+/)
    return encontrado ? parseFloat(encontrado[0].replace(',', '.')) : null
}

function ordenaContaineres(containeres) {
    if (!ordenacao.coluna) return containeres

    const valorDe = ordenacao.coluna === 'cpu'
        ? docker => cpuEmPercentual(docker.cpu)
        : docker => memoriaEmMb(docker.mem)

    return [...containeres].sort((a, b) => {
        const valorA = valorDe(a)
        const valorB = valorDe(b)
        if (valorA === null) return valorB === null ? 0 : 1
        if (valorB === null) return -1
        return ordenacao.direcao === 'desc' ? valorB - valorA : valorA - valorB
    })
}

function atualizaBotoesOrdenacao() {
    sortButtons.forEach(botao => {
        const ativo = botao.dataset.sort === ordenacao.coluna
        const seta = botao.querySelector('.sort-arrow')
        botao.setAttribute('aria-pressed', String(ativo))
        seta.textContent = ativo ? (ordenacao.direcao === 'desc' ? '▼' : '▲') : ''
        if (ativo) {
            const criterio = botao.dataset.sort === 'cpu' ? 'CPU' : 'Memória'
            const sentido = ordenacao.direcao === 'desc' ? 'maior para o menor' : 'menor para o maior'
            botao.setAttribute('aria-label', `${criterio}, do ${sentido}`)
        } else {
            botao.removeAttribute('aria-label')
        }
    })
}

function renderizaContaineres(containeres) {
    if (containeres.length === 0) {
        exibeEstado('Nenhum contêiner em execução no momento.')
        return
    }

    const fragmento = document.createDocumentFragment()
    ordenaContaineres(containeres).forEach(docker => fragmento.appendChild(criaCard(docker)))
    grid.replaceChildren(fragmento)
}

sortButtons.forEach(botao => {
    botao.addEventListener('click', () => {
        if (ordenacao.coluna === botao.dataset.sort) {
            ordenacao.direcao = ordenacao.direcao === 'desc' ? 'asc' : 'desc'
        } else {
            ordenacao.coluna = botao.dataset.sort
            ordenacao.direcao = 'desc'
        }
        atualizaBotoesOrdenacao()
        if (containeresAtuais !== null) renderizaContaineres(containeresAtuais)
    })
})

function atualizaTotais(containeres) {
    const memoriaMb = containeres.reduce((total, docker) => {
        const memoria = memoriaEmMb(docker.mem)
        return memoria === null ? total : total + memoria
    }, 0)
    const cpuPercentual = containeres.reduce((total, docker) => {
        const cpu = String(docker.cpu || '').match(/[\d.,]+/)
        return cpu ? total + parseFloat(cpu[0].replace(',', '.')) : total
    }, 0)

    totalMemory.textContent = memoriaMb >= 1000 ? `${(memoriaMb / 1000).toFixed(2)} GB` : `${memoriaMb.toFixed(1)} MB`
    totalCpu.textContent = `${cpuPercentual.toFixed(2)}%`
}

function exibeEstado(mensagem, icone = 'fa-circle-exclamation') {
    grid.innerHTML = ''
    const estado = document.createElement('div')
    estado.className = 'empty-state'
    const simbolo = document.createElement('i')
    simbolo.className = `fa-brands ${icone}`
    simbolo.setAttribute('aria-hidden', 'true')
    estado.append(simbolo, document.createTextNode(mensagem))
    grid.appendChild(estado)
}

function criaCard(docker) {
    const card = document.createElement('article')
    card.className = 'card'

    const cabecalho = document.createElement('div')
    cabecalho.className = 'card-head'
    const icone = document.createElement('span')
    icone.className = 'container-icon'
    icone.innerHTML = '<i class="fa-brands fa-docker" aria-hidden="true"></i>'
    const identidade = document.createElement('div')
    identidade.style.minWidth = '0'
    const nome = document.createElement('h3')
    nome.textContent = docker.name || 'Contêiner sem nome'
    const status = document.createElement('span')
    status.className = 'status'
    status.textContent = 'Em execução'
    identidade.append(nome, status)
    cabecalho.append(icone, identidade)

    const cpu = document.createElement('p')
    cpu.className = 'info'
    cpu.append('Processador')
    const cpuValor = document.createElement('span')
    cpuValor.textContent = docker.cpu || '—'
    cpu.appendChild(cpuValor)

    const memoria = document.createElement('p')
    memoria.className = 'info'
    memoria.append('Memória (uso / limite)')
    const memoriaValor = document.createElement('span')
    memoriaValor.textContent = docker.mem ? formataMemoria(docker.mem) : '—'
    memoria.appendChild(memoriaValor)

    card.append(cabecalho, cpu, memoria)
    return card
}

async function buscaDados() {
    try {
        const resposta = await fetch('/api/stats')
        if (!resposta.ok) throw new Error(`Servidor respondeu com status ${resposta.status}`)
        const containeres = await resposta.json()
        if (!Array.isArray(containeres)) throw new Error('Resposta do servidor inválida')

        connectionStatus.textContent = 'Atualizado em tempo real'
        containeresAtuais = containeres
        atualizaTotais(containeres)
        renderizaContaineres(containeres)
    } catch (erro) {
        console.error('Erro ao buscar dados do servidor:', erro)
        connectionStatus.textContent = 'Servidor indisponível'
        exibeEstado('Não foi possível conectar. Verifique se o servidor está rodando em localhost:3000.')
    }
}

buscaDados()
setInterval(buscaDados, 2000)

;(function () {
    var hoje = new Date()
    var ano = document.getElementById('ano-atual')
    if (ano) ano.textContent = hoje.getFullYear()
    var data = document.querySelector('.date-atualizacao')
    if (data) {
        data.textContent = hoje.toLocaleDateString('pt-BR', {
            day: '2-digit',
            month: 'long',
            year: 'numeric'
        })
    }
    var logo = document.querySelector('footer .footer-brand-heading > img')
    if (logo) {
        function esconderLogo() { logo.style.visibility = 'hidden' }
        logo.addEventListener('error', esconderLogo)
        if (logo.complete && logo.naturalWidth === 0) esconderLogo()
    }
})()
