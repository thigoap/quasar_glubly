/**
 * Lightweight Brazilian Portuguese (pt-BR) message catalog.
 *
 * Code, identifiers and comments stay in English. Every user-facing string in the
 * app (menus, labels, dialogs, notifications) lives here. Quasar's own component
 * labels come from the built-in `pt-BR` language pack configured in quasar.config.ts.
 */
export const messages = {
  'app.name': 'Glubly',
  'app.tagline': 'Hidratação leve no seu dia',
  'app.description':
    'Lembretes gentis e registro rápido para você beber mais água ao longo do dia.',

  'nav.home': 'Início',
  'nav.history': 'Histórico',
  'nav.settings': 'Ajustes',
  'nav.aria': 'Navegação principal',
  'theme.toggle_aria': 'Alternar tema claro e escuro',

  'common.save': 'Salvar',
  'common.cancel': 'Cancelar',
  'common.back': 'Voltar',
  'common.next': 'Continuar',
  'common.skip': 'Pular',
  'common.finish': 'Concluir',
  'common.close': 'Fechar',
  'common.delete': 'Excluir',
  'common.edit': 'Editar',
  'common.undo': 'Desfazer',
  'common.ok': 'Entendi',
  'common.error': 'Algo deu errado. Tente novamente.',
  'common.loading': 'Carregando…',
  'common.optional': 'opcional',

  'sync.guest': 'Modo convidado',
  'sync.synced': 'Sincronizado',
  'sync.syncing': 'Sincronizando…',
  'sync.offline': 'Sem conexão — dados salvos no dispositivo',
  'sync.auth_expired': 'Sessão expirada — entre novamente para sincronizar',
  'sync.error': 'Não foi possível sincronizar',
  'sync.label': 'Status da sincronização',
  'sync.now': 'Sincronizar agora',
  'sync.last_sync': 'Última sincronização: {when}',
  'sync.never': 'Ainda não sincronizado',
  'sync.pending': '{count} aguardando envio',
  'sync.done': 'Tudo sincronizado',

  'validation.goal_range': 'Informe uma meta entre 500 e 10.000 ml.',
  'validation.amount_range': 'Informe uma quantidade entre 100 e 5.000 ml.',
  'validation.name_too_long': 'Use no máximo 60 caracteres.',
  'validation.end_before_start': 'O horário final deve ser depois do horário inicial.',
  'validation.no_days': 'Escolha pelo menos um dia da semana.',
  'validation.interval_range': 'Escolha um intervalo entre 5 minutos e 12 horas.',
  'validation.no_fixed_times': 'Adicione pelo menos um horário.',
  'validation.invalid_fixed_time': 'Use o formato HH:MM nos horários fixos.',
  'validation.fixed_time_outside':
    'Os horários fixos precisam estar entre o início e o fim do período.',
  'validation.invalid_start_time': 'Informe um horário inicial válido (HH:MM).',
  'validation.invalid_end_time': 'Informe um horário final válido (HH:MM).',
  'validation.time_invalid': 'Informe um horário válido.',

  'days.short.0': 'Dom',
  'days.short.1': 'Seg',
  'days.short.2': 'Ter',
  'days.short.3': 'Qua',
  'days.short.4': 'Qui',
  'days.short.5': 'Sex',
  'days.short.6': 'Sáb',
  'days.full.0': 'Domingo',
  'days.full.1': 'Segunda-feira',
  'days.full.2': 'Terça-feira',
  'days.full.3': 'Quarta-feira',
  'days.full.4': 'Quinta-feira',
  'days.full.5': 'Sexta-feira',
  'days.full.6': 'Sábado',

  'onboarding.step_of': 'Passo {current} de {total}',
  'onboarding.welcome.title': 'Hidrate-se com leveza',
  'onboarding.welcome.subtitle':
    'O Glubly ajuda você a beber água ao longo do dia, com registros rápidos e lembretes gentis — inclusive sem internet.',
  'onboarding.welcome.bullet_quick': 'Um toque para registrar cada gole',
  'onboarding.welcome.bullet_offline': 'Funciona offline e sincroniza depois',
  'onboarding.welcome.bullet_guest': 'Comece como convidado e entre com Google quando quiser',
  'onboarding.welcome.cta': 'Vamos lá',
  'onboarding.profile.title': 'Do seu jeito',
  'onboarding.profile.subtitle':
    'Estas informações são opcionais e podem ser alteradas depois em Ajustes.',
  'onboarding.name.label': 'Nome (opcional)',
  'onboarding.name.placeholder': 'Como podemos te chamar?',
  'onboarding.goal.label': 'Meta diária de água (ml)',
  'onboarding.goal.helper':
    'Escolha uma meta que faça sentido para você. Não é orientação médica e você pode ajustar quando quiser.',
  'onboarding.reminders.title': 'Lembretes gentis',
  'onboarding.reminders.subtitle':
    'Ative notificações locais para receber um lembrete nos horários que escolher. Elas funcionam sem internet e pausam sozinhas quando você bate a meta do dia.',
  'onboarding.reminders.cta': 'Começar a usar',
  'onboarding.reminders.later': 'Agora não',

  'home.greeting_named': 'Olá, {name}!',
  'home.greeting': 'Olá!',
  'home.subtitle': 'Que tal mais um gole de água?',
  'home.progress_label': 'Progresso de hidratação de hoje',
  'home.of_goal': 'de {goal} ml',
  'home.goal_card': 'Meta diária',
  'home.remaining_card': 'Falta',
  'home.streak_card': 'Sequência',
  'home.goal_reached': 'Meta atingida!',
  'home.goal_reached_hint': 'Parabéns, você bateu sua meta de hoje. 🎉',
  'home.streak_days_one': '{count} dia',
  'home.streak_days_other': '{count} dias',
  'home.streak_hint_none': 'Bata a meta hoje para começar',
  'home.streak_hint': 'Dias seguidos batendo a meta',
  'home.quick_add_title': 'Adicionar água',
  'home.quick_add_aria': 'Adicionar {amount} ml de água',
  'home.custom_add': 'Outra quantidade',
  'home.entries_title': 'Registros de hoje',
  'home.entries_count': '{count} registro(s)',
  'home.empty_title': 'Nenhum gole ainda',
  'home.empty_subtitle': 'Toque em uma quantidade acima para registrar sua primeira água de hoje.',
  'home.added_snackbar': '+{amount} ml registrados',
  'home.updated_snackbar': 'Registro atualizado',
  'home.deleted_snackbar': 'Registro excluído',
  'home.edit_aria': 'Editar registro de {amount} ml',
  'home.delete_aria': 'Excluir registro de {amount} ml',
  'home.auth_expired':
    'Sua sessão expirou. Seus registros continuam salvos aqui; entre novamente para sincronizar.',
  'home.sign_in_again': 'Entrar novamente',

  'entry.add_title': 'Outra quantidade',
  'entry.edit_title': 'Editar registro',
  'entry.amount_label': 'Quantidade (ml)',
  'entry.time_label': 'Horário',
  'entry.time_helper': 'O registro pertence ao dia local em que foi consumido.',
  'entry.add_cta': 'Adicionar',
  'entry.save_cta': 'Salvar alterações',
  'entry.time_aria': 'Horário do registro',

  'notifications.title': 'Hora de beber água 💧',
  'notifications.body': 'Que tal um copo de água agora? Toque para registrar no Glubly.',
  'notifications.permission_title': 'Ativar notificações?',
  'notifications.permission_message':
    'Para enviar lembretes de hidratação, o Glubly precisa da permissão de notificações deste dispositivo. Os lembretes são locais, funcionam offline e você pode desativá-los quando quiser em Ajustes.',
  'notifications.permission_allow': 'Permitir',
  'notifications.permission_later': 'Agora não',
  'notifications.permission_denied':
    'As notificações estão bloqueadas neste dispositivo. Para ativá-las, permita notificações para o Glubly nas configurações do navegador ou do aparelho.',
  'notifications.permission_denied_title': 'Permissão não concedida',
  'notifications.permission_unsupported':
    'Este navegador não oferece suporte a notificações locais. Você ainda pode acompanhar sua hidratação normalmente.',
  'notifications.enabled_snackbar': 'Lembretes ativados',
  'notifications.disabled_snackbar': 'Lembretes desativados',
  'notifications.saved_snackbar': 'Lembretes salvos',

  'reminders.enable': 'Ativar lembretes',
  'reminders.enable_hint':
    'Enviamos notificações locais apenas nos dias e horários escolhidos — e pausamos quando sua meta do dia é atingida.',
  'reminders.window': 'Período dos lembretes',
  'reminders.start': 'Início',
  'reminders.end': 'Fim',
  'reminders.frequency': 'Frequência',
  'reminders.freq_interval': 'A cada intervalo',
  'reminders.freq_fixed': 'Horários fixos',
  'reminders.interval': 'Intervalo entre lembretes',
  'reminders.fixed_times': 'Horários fixos',
  'reminders.add_time': 'Adicionar horário',
  'reminders.remove_time': 'Remover horário das {time}',
  'reminders.no_fixed_times': 'Nenhum horário adicionado ainda.',
  'reminders.days': 'Dias da semana',
  'reminders.days_all': 'Todos os dias',
  'reminders.days_weekdays': 'Seg a Sex',
  'reminders.days_weekend': 'Fim de semana',
  'reminders.day_toggle_aria': '{day}',
  'reminders.preview_next': 'Próximo lembrete: {when}',
  'reminders.preview_none': 'Nenhum lembrete futuro com esta configuração hoje.',
  'reminders.preview_goal': 'Hoje sua meta já foi atingida — os lembretes voltam amanhã.',
  'reminders.next_today': 'hoje às {time}',
  'reminders.next_tomorrow': 'amanhã às {time}',
  'reminders.next_date': '{date} às {time}',
  'reminders.save': 'Salvar lembretes',
  'reminders.saving': 'Salvando…',
  'reminders.save_hint': 'As alterações valem para os próximos lembretes.',
  'reminders.web_note':
    'No navegador, os lembretes chegam enquanto o app está aberto ou instalado e ativo. No app nativo (Android/iOS), eles funcionam em segundo plano.',
  'reminders.interval_minutes': 'A cada {minutes} minutos',
  'reminders.interval_hour': 'A cada 1 hora',
  'reminders.interval_hours': 'A cada {hours} horas',
  'reminders.interval_hours_half': 'A cada {hours}h30',

  'history.title': 'Histórico',
  'history.week_title': 'Esta semana',
  'history.week_total': '{total} ml consumidos',
  'history.week_goal_days': '{met} de 7 dias com a meta batida',
  'history.week_average': 'Média diária: {average} ml',
  'history.calendar_title': 'Calendário',
  'history.prev_month': 'Mês anterior',
  'history.next_month': 'Próximo mês',
  'history.go_today': 'Hoje',
  'history.day_goal_met': 'meta batida',
  'history.day_goal_missed': 'meta não batida',
  'history.day_no_data': 'sem registros',
  'history.day_future': 'dia futuro',
  'history.calendar_aria': '{date}: {status}, {total} ml de {goal} ml',
  'history.selected_total': '{total} ml de {goal} ml',
  'history.selected_empty': 'Nenhum registro neste dia.',
  'history.selected_goal_met': 'Meta batida 🎉',
  'history.selected_remaining': 'Faltam {amount} ml para a meta',
  'history.empty_title': 'Seu histórico aparecerá aqui',
  'history.empty_subtitle':
    'Assim que você registrar água, os dias e o progresso da semana ficam visíveis neste calendário.',
  'history.entry_aria': 'Registro de {amount} ml às {time}',

  'settings.title': 'Ajustes',
  'settings.profile_section': 'Perfil',
  'settings.name_label': 'Nome',
  'settings.name_placeholder': 'Como podemos te chamar?',
  'settings.name_helper': 'Opcional. Usado apenas para personalizar sua saudação.',
  'settings.name_saved': 'Nome atualizado',
  'settings.goal_section': 'Meta diária',
  'settings.goal_label': 'Meta de água por dia (ml)',
  'settings.goal_helper':
    'Escolha uma meta que faça sentido para você. Isso não é orientação médica; ajuste quando quiser.',
  'settings.goal_saved': 'Meta diária atualizada',
  'settings.appearance_section': 'Aparência',
  'settings.theme_label': 'Tema',
  'settings.theme_auto': 'Automático',
  'settings.theme_light': 'Claro',
  'settings.theme_dark': 'Escuro',
  'settings.reminders_section': 'Lembretes',
  'settings.account_section': 'Conta',
  'settings.guest_title': 'Você está como convidado',
  'settings.guest_description':
    'Seus registros ficam salvos apenas neste dispositivo. Entre com o Google para sincronizar entre aparelhos e manter seus dados em segurança.',
  'settings.guest_sign_in': 'Entrar com Google',
  'settings.sign_in_unavailable':
    'Login indisponível: configure as variáveis do Supabase neste ambiente (veja o README).',
  'settings.sign_in_error': 'Não foi possível entrar com o Google. Tente novamente.',
  'settings.signing_in': 'Conectando…',
  'settings.signed_in_as': 'Conectado como',
  'settings.sign_out': 'Sair',
  'settings.sign_out_title': 'Sair da conta?',
  'settings.sign_out_message':
    'Seus dados continuam sincronizados na nuvem. Neste dispositivo eles serão removidos e o app volta ao modo convidado.',
  'settings.sign_out_confirm': 'Sair',
  'settings.sign_out_cancel': 'Ficar',
  'settings.migrating': 'Sincronizando seus dados locais…',
  'settings.sync_section': 'Sincronização',
  'settings.sync_now': 'Sincronizar agora',
  'settings.sync_success': 'Sincronização concluída',
  'settings.account_sync_pending': '{count} registro(s) aguardando envio',
  'settings.about_section': 'Sobre',
  'settings.about_text':
    'Glubly · versão 0.1.0 · Seus dados ficam no dispositivo e, se você entrar com Google, também no seu projeto Supabase.',

  'not_found.title': 'Página não encontrada',
  'not_found.subtitle': 'O endereço que você tentou abrir não existe.',
  'not_found.back': 'Voltar ao início',
} as const;

export type MessageKey = keyof typeof messages;
export type MessageParams = Record<string, string | number>;

/** Returns the pt-BR message for `key`, replacing `{param}` placeholders. */
export function t(key: MessageKey, params?: MessageParams): string {
  let text: string = messages[key];
  if (params) {
    for (const [name, value] of Object.entries(params)) {
      text = text.replaceAll(`{${name}}`, String(value));
    }
  }
  return text;
}
