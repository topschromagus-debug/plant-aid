
import {Modal} from './index'
export default function TermsModal({ isOpen, onClose }) {
  const sections = [
    { title: '1. Acceptance of Terms', body: 'By creating an account or using PlantAid, you agree to these Terms & Conditions. If you do not agree, please do not use the app.' },
    { title: '2. Your Account', body: 'You must sign up with a valid email address and verify it with the code we send you. You are responsible for keeping your login details secure and for all activity under your account. Please provide accurate information and tell us if you suspect unauthorized access.' },
    { title: '3. What PlantAid Does', body: 'PlantAid is a personal plant care assistant. You can add plants to your garden, record journal entries and growth progress, set care reminders, scan plants for AI-assisted diagnosis, and view weather for your location. Features may change, be improved, or be removed over time.' },
    { title: '4. Your Content', body: 'Photos, notes, journal entries, and plant details you add remain yours. You give PlantAid permission to store and display them within your account so the app can work. Only upload content you have the right to use, and nothing unlawful or harmful.' },
    { title: '5. Data We Collect & Privacy', body: 'We store your account details, garden, journal, reminders, and saved photos in Google Firebase (Authentication and Firestore), and your data is tied to your account. We do not sell your personal data. Some preferences, such as your light/dark theme, are saved on your device.' },
    { title: '6. Camera & Location', body: 'The camera is used only when you choose to scan a plant, and only after your browser or device asks for permission. Location is used to show local weather. If you deny permission, we may estimate an approximate location from your IP address, or you can pick a location manually. You can change permissions in your device or browser settings at any time.' },
    { title: '7. Third-Party Services', body: 'PlantAid relies on other services to work: Google Gemini (AI plant analysis, to which scanned images and related details are sent), OpenWeatherMap (weather and place lookup using your coordinates or location name), a public IP-location service (approximate location fallback), EmailJS (verification codes, reminder emails, and feedback messages), and Google Firebase (login and storage). Their own terms and privacy policies also apply, and we are not responsible for their availability or practices.' },
    { title: '8. Reminders & Notifications', body: 'Care reminders and email alerts are provided as a convenience. Delivery may be delayed or fail because of connectivity, email filtering, or device settings, so please do not rely on them as your only way to care for your plants.' },
    { title: '9. AI & Care Guidance Disclaimer', body: 'Plant identification, diagnosis, and care advice are generated with AI and general botanical information, and may be inaccurate or incomplete. They are for informational purposes only and are not professional horticultural, agricultural, veterinary, or medical advice. Take extra care with plants that may be toxic to pets or people, and consult a qualified expert for serious problems. Weather data is also provided as-is.' },
    { title: '10. Acceptable Use', body: 'You agree not to misuse PlantAid, including attempting to access other users\' data, interfering with the service, reverse engineering it, using automated tools to overload it, or using it for unlawful purposes. We may suspend or close accounts that violate these terms.' },
    { title: '11. Limitation of Liability', body: 'PlantAid is provided "as is" and "as available" without warranties of any kind. To the fullest extent permitted by law, we are not liable for plant loss or damage, incorrect recommendations, missed reminders, data loss, or service interruptions arising from your use of the app.' },
    { title: '12. Deleting Your Data', body: 'You may stop using PlantAid at any time and may ask us to delete your account and the data stored with it. Some information may remain briefly in backups or with third-party providers according to their own policies.' },
    { title: '13. Changes to These Terms', body: 'We may update these terms from time to time. When we do, the updated version will be available in the app, and continuing to use PlantAid after changes means you accept them.' },
    { title: '14. Contact', body: 'Questions or concerns about these terms? Send us a message through the Feedback option in the app.' },
  ];

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Terms & Conditions">
      <div className="space-y-4 pb-2">
        {sections.map(({ title, body }) => (
          <div key={title}>
            <p className="text-sm font-bold text-black mb-1">{title}</p>
            <p className="text-xs text-[#47464a] leading-relaxed">{body}</p>
          </div>
        ))}
        <button
          onClick={onClose}
          className="w-full py-3 rounded-xl bg-[#1b6b51] text-white text-sm font-bold hover:bg-[#237157] transition-colors mt-2"
        >
          I Understand
        </button>
      </div>
    </Modal>
  );
}
