import { motion } from 'framer-motion';
import { ShieldCheck, FileText } from 'lucide-react';

const CONTENT = {
  privacy: {
    title: 'Privacy Policy',
    icon: ShieldCheck,
    intro:
      'TransPrice collects only the information needed to provide transparent transport fare information and account features.',
    sections: [
      {
        heading: 'Information we collect',
        body: 'When you create an account we store your name, email address, phone number and role. Usage data such as saved routes, trip records and submitted reports is linked to your account so the service can show your history.',
      },
      {
        heading: 'How we use your information',
        body: 'Your data is used to authenticate you, personalise fare and route recommendations, process reports and complaints, and keep the platform secure. We do not sell personal information.',
      },
      {
        heading: 'Data storage and security',
        body: 'Account and transport data are stored on secured systems with access limited to authorised administrators. Passwords are never displayed or shared through the platform.',
      },
      {
        heading: 'Your choices',
        body: 'You can update your profile, change notification preferences, or delete your account from the Settings page. Deleting your account removes your profile and saved preferences from the platform.',
      },
      {
        heading: 'Contact',
        body: 'For privacy questions, contact the TransPrice team through the Contact page.',
      },
    ],
  },
  terms: {
    title: 'Terms of Service',
    icon: FileText,
    intro:
      'By using TransPrice you agree to use the platform responsibly and to rely on published fare information as guidance.',
    sections: [
      {
        heading: 'Using the service',
        body: 'TransPrice provides fare, route, fuel price and transport update information. You agree not to misuse the platform, submit false reports, or attempt to disrupt the service.',
      },
      {
        heading: 'Accounts',
        body: 'You are responsible for keeping your login details secure and for activity performed under your account. Provide accurate information when registering or updating your profile.',
      },
      {
        heading: 'Fare information',
        body: 'Fares are published by authorised operators and authorities. While we work to keep information current, actual fares may vary. Always confirm with the operator before travelling.',
      },
      {
        heading: 'Reports and complaints',
        body: 'Reports and complaints submitted through the platform may be reviewed by operators, cooperatives or authorities. Submit only accurate information and use respectful language.',
      },
      {
        heading: 'Changes to these terms',
        body: 'We may update these terms as the platform evolves. Continued use of TransPrice after changes are published means you accept the updated terms.',
      },
    ],
  },
};

export default function LegalPage({ kind = 'privacy' }) {
  const content = CONTENT[kind] || CONTENT.privacy;
  const Icon = content.icon;

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      className="mx-auto max-w-3xl px-4 py-12 sm:px-6"
    >
      <div className="flex items-center gap-3">
        <span className="inline-flex rounded-xl bg-green-50 p-3 text-green-600 dark:bg-green-900/30 dark:text-green-400">
          <Icon size={22} />
        </span>
        <div>
          <h1 className="text-3xl font-bold text-neutral-900 dark:text-white">{content.title}</h1>
          <p className="text-sm text-neutral-500 dark:text-neutral-400">Last updated January 2026</p>
        </div>
      </div>

      <p className="mt-6 text-neutral-600 dark:text-neutral-300">{content.intro}</p>

      <div className="mt-8 space-y-6">
        {content.sections.map((section) => (
          <section key={section.heading}>
            <h2 className="text-lg font-semibold text-neutral-900 dark:text-white">{section.heading}</h2>
            <p className="mt-2 text-sm leading-6 text-neutral-600 dark:text-neutral-400">{section.body}</p>
          </section>
        ))}
      </div>
    </motion.div>
  );
}
