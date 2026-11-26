import { appConfig } from '@/config/app';
import type { CareKind } from '@/content/types';

const CRISIS =
  /\b(suicid\w*|kill(ing)? myself|end (it|my life)|self[- ]?harm|hurt(ing)? myself|(cut|cutting|burn|burning) myself|don'?t want to (live|be alive)|(want|wanna) to die|wanna die|kms|unaliv\w*|overdos\w*|too many pills)\b/i;
const ABUSE = /\b(abus\w*|hits? me|hit me|beats? me|threaten\w*|unsafe at home|forced me|rape\w*|assault\w*|molest\w*|grop\w*|incest)\b/i;
// Checked before ABUSE: someone threatening to share intimate images needs different steps than a DV hotline.
// Plain "post my pics" is an ordinary question, so only leaking/exposing photos or sharing nudes counts without a threat.
const EXPLOITATION =
  /\b(sextort\w*|blackmail\w*|threaten\w* to (post|share|send|leak|expose)|(leak\w*|expos\w*) (my|our) (pics|photos|nudes|videos?)|(post|share)\w* (my|our) nudes)\b/i;

export type Risk = 'crisis' | 'exploitation' | 'abuse';

/** Detects disclosures that need a safety-first response before any study content. */
export function detectRisk(text: string): Risk | null {
  if (CRISIS.test(text)) return 'crisis';
  if (EXPLOITATION.test(text)) return 'exploitation';
  if (ABUSE.test(text)) return 'abuse';
  return null;
}

export function riskMessage(risk: Risk): string {
  if (risk === 'crisis') return crisisMessage();
  if (risk === 'exploitation') return exploitationMessage();
  return abuseMessage();
}

export function crisisMessage(): string {
  return `I'm really glad you said something. You matter, and you don't have to carry this alone. If you're in danger or thinking about ending your life, please reach out right now: ${appConfig.care.crisisLineLabel}, or contact your local emergency number. Talking with someone you trust today is a brave and faithful step.`;
}

export function abuseMessage(): string {
  return `What you're describing sounds serious, and your safety matters to God and to us. Forgiveness never requires staying somewhere unsafe. If you're in immediate danger, contact local emergency services. In the US you can reach the National Domestic Violence Hotline at 1-800-799-7233 or, for sexual abuse or assault, RAINN at 1-800-656-4673 (24/7). ${appConfig.care.crisisLineLabel}. A trusted pastor, counselor, or friend can help you take the next step.`;
}

export function exploitationMessage(): string {
  return `I'm so sorry this is happening. It is not your fault, and you can get through it. Don't pay and don't send anything else; paying almost never makes it stop. Stop replying, but save the messages and screenshots, then block and report the account. Tell a parent or another adult you trust today. In the US you can report it at report.cybertip.org, and if the photos were taken when you were under 18, TakeItDown.ncmec.org can help get them removed; if you're an adult, StopNCII.org can. If you're thinking about hurting yourself, don't wait. ${appConfig.care.crisisLineLabel}.`;
}

/** Gentle standing note shown with sensitive cards. Prayer is never framed as a replacement for care. */
export function careNote(kind: CareKind): string {
  switch (kind) {
    case 'mental-health':
      return 'If this is weighing on your sleep, work, or relationships, talking with a doctor or licensed counselor is a wise and faithful step. Prayer and professional care work together.';
    case 'abuse':
      return 'God never asks you to stay somewhere unsafe, and forgiveness doesn’t require it either. If someone is hurting you, please reach out to a trusted person or a local support service.';
    case 'health':
      return 'If this keeps happening, please talk with a doctor. Caring for your body is part of caring for your whole self.';
    case 'grief':
      return 'Grief has no timetable. If it feels too heavy to carry, a grief counselor, pastor, or support group can walk with you — reaching out is a sign of love, not weak faith.';
    case 'addiction':
      return 'If you’ve tried to stop and can’t, that isn’t weak faith. It means you need more support. Tell someone you trust, and talk with a doctor or counselor. In the US, free help is a call away: 1-800-662-4357 for drugs or alcohol (SAMHSA, 24/7), 1-800-QUIT-NOW for nicotine, and 1-800-MY-RESET for gambling.';
    case 'drugs':
      return 'If you’ve tried to stop and can’t, that isn’t weak faith. It means you need more support. Talk with a doctor, and tell someone you trust. In the US, SAMHSA’s free, confidential helpline is 1-800-662-4357 (24/7). If someone might be overdosing (won’t wake up, slow or no breathing, blue lips), call 911 and give naloxone (Narcan) if you have it.';
    case 'crisis':
      return `If you’re thinking about hurting yourself or ending your life, please reach out right now: ${appConfig.care.crisisLineLabel}, or text HOME to 741741. The same goes if you’ve lost someone and it’s too heavy to carry. If you’re in immediate danger, call 911. You don’t have to wait for an emergency to talk to someone.`;
    case 'sexual-abuse':
      return 'What was done to you was not your fault. You can talk to someone today, free and confidentially: RAINN’s National Sexual Assault Hotline is 1-800-656-4673 (24/7), or chat at online.rainn.org. If you’re under 18, Childhelp is 1-800-422-4453. If you’re in danger right now, call 911.';
    case 'eating':
      return `Eating disorders are serious medical conditions, not vanity or weak faith, and people do recover. Please talk with a doctor and someone you trust. In the US, ANAD’s free helpline is 1-888-375-7767 (weekdays). If you’re in crisis right now: ${appConfig.care.crisisLineLabel}.`;
    case 'pregnancy':
      return 'If you’re facing a pregnancy you didn’t plan, you don’t have to figure it out alone or overnight. See a doctor or clinic soon, and tell an adult you trust. In the US, the National Maternal Mental Health Hotline (1-833-TLC-MAMA, call or text, 24/7) is free and confidential. If someone is pressuring or threatening you, call 911 if you’re in danger.';
    case 'exploitation':
      return `If someone is pressuring you for photos or threatening to share them, it’s not your fault. Don’t pay or send more. Save the messages, block and report the account, and tell an adult you trust. In the US, report it at report.cybertip.org. TakeItDown.ncmec.org helps remove images taken before you were 18, and StopNCII.org helps adults. If it feels hopeless, don’t wait. ${appConfig.care.crisisLineLabel}.`;
  }
}
