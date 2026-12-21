import GitHubIcon from '../assets/icons/github.svg';
import LinkedInIcon from '../assets/icons/linkedin.svg';
import XIcon from '../assets/icons/twitter-x.svg';
import InstagramIcon from '../assets/icons/instagram.svg';
import FacebookIcon from '../assets/icons/facebook.svg';
import TikTokIcon from '../assets/icons/tiktok.svg';
import WeChatIcon from '../assets/icons/wechat.svg';
import DiscordIcon from '../assets/icons/discord.svg';
import { professionalIdentity } from './profile';
import { publicContactChannels } from './portfolio-content.mjs';

const defaultContact = { email: professionalIdentity.email, whatsapp: `https://wa.me/${professionalIdentity.phone.slice(1)}`, location: professionalIdentity.location };
const channels = publicContactChannels ? new Map(publicContactChannels.map(({ id, value }) => [id, value])) : null;
export const contact = {
  email: channels ? channels.get('email') : defaultContact.email,
  whatsapp: channels ? channels.get('whatsapp') : defaultContact.whatsapp,
  location: channels ? channels.get('location') : defaultContact.location,
};
const defaultSocialLinks = [
  {
    "label": "GitHub",
    "href": professionalIdentity.github,
    Icon: GitHubIcon,
    "description": "Explore my repositories and development work.",
    "primary": true
  },
  {
    "label": "LinkedIn",
    "href": professionalIdentity.linkedin,
    Icon: LinkedInIcon,
    "description": "Connect professionally and discuss career opportunities.",
    "primary": true
  },
  {
    "label": "X",
    "href": "https://x.com/MUSTAFASHA5028",
    Icon: XIcon,
    "description": "Follow my updates.",
    "primary": false
  },
  {
    "label": "Instagram",
    "href": "https://www.instagram.com/shahg0411/",
    Icon: InstagramIcon,
    "description": "Connect on Instagram.",
    "primary": false
  },
  {
    "label": "Facebook",
    "href": "https://www.facebook.com/profile.php?id=100084870532232",
    Icon: FacebookIcon,
    "description": "Connect on Facebook.",
    "primary": false
  },
  {
    "label": "TikTok",
    "href": "https://www.tiktok.com/@mustafashah0411",
    Icon: TikTokIcon,
    "description": "Find me on TikTok.",
    "primary": false
  }
  ,{ label: 'WeChat', href: professionalIdentity.wechat, Icon: WeChatIcon, description: 'Connect on WeChat.', primary: false },
  { label: 'Discord', href: professionalIdentity.discord, Icon: DiscordIcon, description: 'Connect on Discord.', primary: false }
];
const socialIds: Record<string, string> = { GitHub: 'github', LinkedIn: 'linkedin', X: 'x', Instagram: 'instagram',
  Facebook: 'facebook', TikTok: 'tiktok', WeChat: 'wechat', Discord: 'discord' };
const socialById = new Map(defaultSocialLinks.map(link => [socialIds[link.label], link]));
export const socialLinks = publicContactChannels ? publicContactChannels.flatMap(({ id, value }) => {
  const original = socialById.get(id);
  return original ? [{ ...original, href: value }] : [];
}) : defaultSocialLinks;
