import nodemailer from "nodemailer";
import { env } from "@/lib/env";
import type { IndicacaoPayload } from "@/schemas/indicacao.schema";
import { gerarEmailNotificacao } from "@/lib/email-templates/notificacao.template";
import { gerarEmailNotificacaoInterna } from "@/lib/email-templates/notificacao-interna.template";
import { gerarEmailAlertaSistema } from "@/lib/email-templates/alerta-sistema.template";

/**
 * Service — Envio de E-mails via SMTP
 *
 * Responsabilidade única: enviar os e-mails de indicação
 * (notificação ao afiliado + notificação interna).
 *
 * Configuração via variáveis de ambiente:
 * SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS, SMTP_FROM_NAME,
 * INTERNAL_NOTIFICATION_EMAILS, ALERT_EMAILS
 */

function getSmtpConfig() {
    const host = process.env.SMTP_HOST;
    const port = Number(process.env.SMTP_PORT) || 587;
    const user = process.env.SMTP_USER;
    const pass = process.env.SMTP_PASS;

    if (!host || !user || !pass) {
        throw new Error(
            "Configuração SMTP incompleta. Verifique SMTP_HOST, SMTP_USER e SMTP_PASS no ambiente de execução.",
        );
    }

    return {
        host,
        port,
        secure: port === 465,
        user,
        pass,
    };
}

function criarTransporter() {
    const config = getSmtpConfig();

    return nodemailer.createTransport({
        host: config.host,
        port: config.port,
        secure: config.secure,
        auth: {
            user: config.user,
            pass: config.pass,
        },
    });
}

function getRemetente(): string {
    const nome = process.env.SMTP_FROM_NAME || "Educação ComVida";
    const email = process.env.SMTP_USER || "";
    return `"${nome}" <${email}>`;
}

export async function enviarEmailsIndicacao(
    payload: IndicacaoPayload,
): Promise<void> {
    const transporter = criarTransporter();
    const remetente = getRemetente();

    const envios = [
        {
            label: "afiliado",
            promise: transporter.sendMail({
                from: remetente,
                to: payload.afiliado.email,
                subject: "Obrigado pela indicação!",
                html: gerarEmailNotificacao({
                    nomeAfiliado: payload.afiliado.nome,
                    nomeIndicado: payload.indicado.nome,
                    linkIndicacao: env.appUrl,
                }),
            }),
        },
        {
            label: "equipe-interna",
            promise: transporter.sendMail({
                from: remetente,
                to: env.internalNotificationEmails,
                subject: `Nova indicação recebida: ${payload.indicado.nome}`,
                html: gerarEmailNotificacaoInterna({
                    nomeAfiliado: payload.afiliado.nome,
                    emailAfiliado: payload.afiliado.email,
                    telefoneAfiliado: payload.afiliado.telefone,
                    nomeIndicado: payload.indicado.nome,
                    telefoneIndicado: payload.indicado.telefone,
                    nomeComercial: payload.comercialNome ?? null,
                }),
            }),
        },
    ];

    const resultados = await Promise.allSettled(
        envios.map((envio) => envio.promise),
    );

    resultados.forEach((resultado, index) => {
        if (resultado.status === "rejected") {
            console.error(
                `[EMAIL] Falha ao enviar para ${envios[index]?.label || "desconhecido"}:`,
                resultado.reason,
            );
        }
    });
}

/**
 * Alerta para ALERT_EMAILS quando a indicação não pôde ser salva no CRM.
 * Leva todos os dados para que alguém cadastre a indicação manualmente.
 */
export async function enviarAlertaFalhaIndicacao(
    payload: IndicacaoPayload,
    motivo: string,
): Promise<void> {
    await criarTransporter().sendMail({
        from: getRemetente(),
        to: env.alertEmails,
        subject: `⚠️ Indicação NÃO salva no CRM: ${payload.indicado.nome}`,
        html: gerarEmailAlertaSistema({
            titulo: "Indicação não foi salva no CRM",
            descricao:
                "O banco de dados (Supabase) falhou ao gravar esta indicação. Ela NÃO está no dashboard nem no GHL. Os e-mails normais foram disparados, mas é preciso cadastrar a indicação manualmente.",
            detalhes: [
                { label: "Indicado", valor: payload.indicado.nome },
                { label: "Telefone do indicado", valor: payload.indicado.telefone },
                { label: "Afiliado", valor: payload.afiliado.nome },
                { label: "E-mail do afiliado", valor: payload.afiliado.email },
                { label: "Telefone do afiliado", valor: payload.afiliado.telefone },
                { label: "Comercial", valor: payload.comercialNome ?? null },
            ],
            erro: motivo,
        }),
    });
}

/**
 * Alerta para ALERT_EMAILS quando o keep-alive diário não consegue falar com o banco.
 */
export async function enviarAlertaBancoIndisponivel(motivo: string): Promise<void> {
    await criarTransporter().sendMail({
        from: getRemetente(),
        to: env.alertEmails,
        subject: "⚠️ Supabase indisponível: verificação diária falhou",
        html: gerarEmailAlertaSistema({
            titulo: "Banco de dados indisponível",
            descricao:
                "A verificação diária (cron keep-alive) não conseguiu consultar o Supabase. Se o projeto estiver pausado, entre no painel do Supabase e clique em Restore. Enquanto isso, novas indicações não serão salvas no CRM.",
            detalhes: [],
            erro: motivo,
        }),
    });
}
