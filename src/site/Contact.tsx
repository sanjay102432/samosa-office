import { ArrowUpRight, Bug, Lightbulb, MessageSquare, Mail } from 'lucide-react';
import { CONTACT, GitHubLogo, LinkedInLogo, LogoMark } from '../components/Brand';

export default function Contact() {
  return (
    <div className="doc-page narrow">
      <header className="doc-page-head">
        <span className="eyebrow-pill"><Mail size={14} /> Contact</span>
        <h1>Get in touch</h1>
        <p>SamosaOffice is designed and built by {CONTACT.name}. Questions, feedback and collaboration ideas are always welcome.</p>
      </header>
      <div className="contact-grid">
        <a className="contact-card github" href={CONTACT.github} target="_blank" rel="noopener noreferrer">
          <span className="contact-logo"><GitHubLogo size={34} /></span>
          <div><h3>GitHub</h3><p>@{CONTACT.githubHandle}</p><small>Source code, issues and feature requests</small></div>
          <ArrowUpRight size={20} className="contact-arrow" />
        </a>
        <a className="contact-card linkedin" href={CONTACT.linkedin} target="_blank" rel="noopener noreferrer">
          <span className="contact-logo"><LinkedInLogo size={34} /></span>
          <div><h3>LinkedIn</h3><p>{CONTACT.name}</p><small>Professional profile and messages</small></div>
          <ArrowUpRight size={20} className="contact-arrow" />
        </a>
      </div>
      <div className="contact-topics">
        <div><Bug size={20} /><h4>Report a bug</h4><p>Open an issue on GitHub. Include your browser and the steps to reproduce it.</p></div>
        <div><Lightbulb size={20} /><h4>Suggest a feature</h4><p>Ideas that keep SamosaOffice fast and private are especially welcome.</p></div>
        <div><MessageSquare size={20} /><h4>Work together</h4><p>Connect on LinkedIn to talk about projects or opportunities.</p></div>
      </div>
      <div className="maker">
        <LogoMark size={44} />
        <div><strong>{CONTACT.name}</strong><span>Creator of SamosaOffice</span></div>
        <div className="row-gap">
          <a className="social-btn" href={CONTACT.github} target="_blank" rel="noopener noreferrer" aria-label="GitHub profile"><GitHubLogo size={18} /> GitHub</a>
          <a className="social-btn" href={CONTACT.linkedin} target="_blank" rel="noopener noreferrer" aria-label="LinkedIn profile"><LinkedInLogo size={18} /> LinkedIn</a>
        </div>
      </div>
    </div>
  );
}
