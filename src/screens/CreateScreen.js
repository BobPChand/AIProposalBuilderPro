import * as React from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, TextInput, ActivityIndicator, Alert, KeyboardAvoidingView, Platform, Modal } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import * as Clipboard from 'expo-clipboard';
import * as FileSystem from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { generateProposal, canGenerate, incrementGenerationsUsed, isSubscribed, getClientProfile, saveClientProfile, saveProposal, hasAIConsent, setAIConsent } from '../services/ApiService';

const THEME = '#059669';
const THEME_LIGHT = '#D1FAE5';

const PROPOSAL_TYPES = [
  { label: 'B2B Services', value: 'b2b_services', icon: 'briefcase', desc: 'Service offering proposals' },
  { label: 'Freelance Project', value: 'freelance_project', icon: 'person', desc: 'Freelance project pitches' },
  { label: 'Sales Pitch', value: 'sales_pitch', icon: 'trending-up', desc: 'Product/service sales' },
  { label: 'Grant Proposal', value: 'grant', icon: 'school', desc: 'Grant & funding requests' },
];

export default function CreateScreen({ route, navigation }) {
  const [projectName, setProjectName] = React.useState('');
  const [proposalType, setProposalType] = React.useState(route.params?.presetType || 'b2b_services');
  const [clientName, setClientName] = React.useState('');
  const [clientCompany, setClientCompany] = React.useState('');
  const [projectDescription, setProjectDescription] = React.useState('');
  const [budget, setBudget] = React.useState('');
  const [timeline, setTimeline] = React.useState('');
  const [proposal, setProposal] = React.useState('');
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState('');
  const [showConsent, setShowConsent] = React.useState(false);
  const [showClientModal, setShowClientModal] = React.useState(false);
  const [generatedId, setGeneratedId] = React.useState(null);

  React.useEffect(() => {
    loadClientProfile();
  }, []);

  const loadClientProfile = async () => {
    const client = await getClientProfile();
    if (client) {
      setClientName(client.name || '');
      setClientCompany(client.company || '');
    }
  };

  const handleGenerate = async () => {
    if (!projectName.trim()) {
      Alert.alert('Project name required', 'Enter a name for your project.');
      return;
    }
    if (!projectDescription.trim()) {
      Alert.alert('Description required', 'Describe your project or proposal.');
      return;
    }

    const consented = await hasAIConsent();
    if (!consented) {
      setShowConsent(true);
      return;
    }

    await proceedWithGeneration();
  };

  const proceedWithGeneration = async () => {
    const allowed = await canGenerate();
    if (!allowed) {
      Alert.alert(
        'Free limit reached',
        'You\'ve used all 3 free proposals. Upgrade to Pro for unlimited proposals.',
        [
          { text: 'Upgrade', onPress: () => navigation.navigate('Upgrade') },
          { text: 'Cancel', style: 'cancel' },
        ]
      );
      return;
    }

    setLoading(true);
    setError('');
    setProposal('');

    // Save client profile
    if (clientName.trim() || clientCompany.trim()) {
      await saveClientProfile({ name: clientName, company: clientCompany });
    }

    const result = await generateProposal({
      project_name: projectName,
      proposal_type: proposalType,
      client_name: clientName,
      client_company: clientCompany,
      project_description: projectDescription,
      budget,
      timeline,
    });

    setLoading(false);

    if (result.success && result.data?.proposal) {
      setProposal(result.data.proposal);
      await incrementGenerationsUsed();
      const saved = await saveProposal({
        projectName,
        proposalType,
        clientName,
        clientCompany,
        projectDescription,
        budget,
        timeline,
        proposalText: result.data.proposal,
      });
      setGeneratedId(saved.id);
    } else {
      setError(result.error || 'Failed to generate proposal. Try again.');
    }
  };

  const handleConsentAccept = async () => {
    await setAIConsent(true);
    setShowConsent(false);
    await proceedWithGeneration();
  };

  const handleConsentDecline = () => {
    setShowConsent(false);
    Alert.alert('Consent required', 'You must consent to AI data processing to generate proposals.');
  };

  const copyProposal = async () => {
    await Clipboard.setStringAsync(proposal);
    Alert.alert('Copied!', 'Proposal copied to clipboard.');
  };

  const shareProposal = async () => {
    try {
      const fileName = `proposal_${Date.now()}.txt`;
      const fileUri = `${FileSystem.cacheDirectory}${fileName}`;
      await FileSystem.writeAsStringAsync(fileUri, proposal, {
        encoding: FileSystem.EncodingType.UTF8,
      });
      if (await Sharing.isAvailableAsync()) {
        await Sharing.shareAsync(fileUri, {
          mimeType: 'text/plain',
          dialogTitle: 'Share Proposal',
        });
      } else {
        Alert.alert('Sharing not available', 'Cannot share on this device.');
      }
    } catch (err) {
      Alert.alert('Error', err.message);
    }
  };

  const goToPitch = () => {
    navigation.navigate('Pitch', {
      proposalText: proposal,
      projectName: projectName,
      proposalType: proposalType,
    });
  };

  return (
    <SafeAreaView style={styles.container}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 100 }}>
          <View style={styles.header}>
            <Text style={styles.title}>Create Proposal</Text>
            <Text style={styles.subtitle}>Generate a professional pitch deck</Text>
          </View>

          {/* Proposal Type Selector */}
          <Text style={styles.label}>Proposal Type</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.typeScroll}>
            {PROPOSAL_TYPES.map((type) => (
              <TouchableOpacity
                key={type.value}
                style={[styles.typeCard, proposalType === type.value && styles.typeCardActive]}
                onPress={() => setProposalType(type.value)}
              >
                <Ionicons name={type.icon} size={22} color={proposalType === type.value ? 'white' : THEME} />
                <Text style={[styles.typeLabel, proposalType === type.value && styles.typeLabelActive]}>{type.label}</Text>
              </TouchableOpacity>
            ))}
          </ScrollView>

          {/* Project Name */}
          <Text style={styles.label}>Project Name *</Text>
          <TextInput
            style={styles.input}
            placeholder="e.g., Website Redesign Proposal"
            value={projectName}
            onChangeText={setProjectName}
          />

          {/* Client Info Row */}
          <View style={styles.rowContainer}>
            <View style={{ flex: 1, marginRight: 8 }}>
              <Text style={styles.label}>Client Name</Text>
              <TextInput
                style={styles.input}
                placeholder="e.g., John Smith"
                value={clientName}
                onChangeText={setClientName}
              />
            </View>
            <View style={{ flex: 1, marginLeft: 8 }}>
              <Text style={styles.label}>Client Company</Text>
              <TextInput
                style={styles.input}
                placeholder="e.g., Acme Corp"
                value={clientCompany}
                onChangeText={setClientCompany}
              />
            </View>
          </View>

          {/* Project Description */}
          <Text style={styles.label}>Project Description *</Text>
          <TextInput
            style={[styles.input, styles.textArea]}
            placeholder="Describe your project, what you're proposing, key deliverables, and value proposition..."
            value={projectDescription}
            onChangeText={setProjectDescription}
            multiline
            numberOfLines={6}
            textAlignVertical="top"
          />

          {/* Budget & Timeline */}
          <View style={styles.rowContainer}>
            <View style={{ flex: 1, marginRight: 8 }}>
              <Text style={styles.label}>Budget (optional)</Text>
              <TextInput
                style={styles.input}
                placeholder="e.g., $10,000"
                value={budget}
                onChangeText={setBudget}
              />
            </View>
            <View style={{ flex: 1, marginLeft: 8 }}>
              <Text style={styles.label}>Timeline (optional)</Text>
              <TextInput
                style={styles.input}
                placeholder="e.g., 6 weeks"
                value={timeline}
                onChangeText={setTimeline}
              />
            </View>
          </View>

          {/* Generate Button */}
          <TouchableOpacity style={styles.generateBtn} onPress={handleGenerate} disabled={loading}>
            {loading ? (
              <ActivityIndicator color="white" />
            ) : (
              <>
                <Ionicons name="sparkles" size={20} color="white" />
                <Text style={styles.generateBtnText}>Generate Proposal</Text>
              </>
            )}
          </TouchableOpacity>

          {/* Error */}
          {error ? (
            <View style={styles.errorBox}>
              <Ionicons name="alert-circle" size={20} color="#FF3B30" />
              <Text style={styles.errorText}>{error}</Text>
            </View>
          ) : null}

          {/* Generated Proposal */}
          {proposal ? (
            <View style={styles.proposalBox}>
              <View style={styles.proposalHeader}>
                <Text style={styles.proposalTitle}>✨ Your Proposal</Text>
                <View style={styles.proposalActions}>
                  <TouchableOpacity style={styles.iconBtn} onPress={copyProposal}>
                    <Ionicons name="copy-outline" size={20} color={THEME} />
                  </TouchableOpacity>
                  <TouchableOpacity style={styles.iconBtn} onPress={shareProposal}>
                    <Ionicons name="share-outline" size={20} color={THEME} />
                  </TouchableOpacity>
                </View>
              </View>
              <ScrollView style={{ maxHeight: 400 }}>
                <Text style={styles.proposalText}>{proposal}</Text>
              </ScrollView>

              {/* Pitch Actions */}
              <View style={styles.pitchActionRow}>
                <TouchableOpacity
                  style={styles.pitchBtn}
                  onPress={goToPitch}
                >
                  <Ionicons name="mic" size={18} color="white" />
                  <Text style={styles.pitchBtnText}>Narrate Pitch</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.pitchBtn, { backgroundColor: THEME_LIGHT }]}
                  onPress={() => navigation.navigate('Pitch', {
                    proposalText: proposal,
                    projectName: projectName,
                    proposalType: proposalType,
                    mode: 'video',
                  })}
                >
                  <Ionicons name="videocam" size={18} color={THEME} />
                  <Text style={[styles.pitchBtnText, { color: THEME }]}>Pitch Video</Text>
                </TouchableOpacity>
              </View>
            </View>
          ) : null}
        </ScrollView>
      </KeyboardAvoidingView>

      {/* AI Consent Modal */}
      <Modal visible={showConsent} transparent animationType="fade" onRequestClose={() => setShowConsent(false)}>
        <View style={styles.modalOverlay}>
          <View style={styles.consentCard}>
            <View style={styles.consentIcon}>
              <Ionicons name="shield-checkmark" size={48} color={THEME} />
            </View>
            <Text style={styles.consentTitle}>AI Data Consent</Text>
            <Text style={styles.consentBody}>
              Proposal AI uses artificial intelligence to generate your proposals. Your project details will be sent to our AI service for processing. We do not store your data permanently. Do you consent to this data processing?
            </Text>
            <View style={styles.consentButtons}>
              <TouchableOpacity style={styles.consentDecline} onPress={handleConsentDecline}>
                <Text style={styles.consentDeclineText}>Decline</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.consentAccept} onPress={handleConsentAccept}>
                <Text style={styles.consentAcceptText}>I Consent</Text>
              </TouchableOpacity>
            </View>
            <TouchableOpacity
              style={styles.eulaLink}
              onPress={() => Alert.alert('End User License Agreement', 'https://superagent-02ccfade.base44.app/functions/appPages?page=proposal_eula')}
            >
              <Text style={styles.eulaLinkText}>View EULA</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#FAFAFA' },
  header: { paddingHorizontal: 20, paddingTop: 20, paddingBottom: 16 },
  title: { fontSize: 28, fontWeight: '800', color: '#1C1C1E' },
  subtitle: { fontSize: 15, color: '#999', marginTop: 4 },
  label: { fontSize: 14, fontWeight: '600', color: '#555', marginTop: 16, marginBottom: 6, paddingHorizontal: 20 },
  typeScroll: { paddingHorizontal: 20, marginBottom: 4 },
  typeCard: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 16, paddingVertical: 12, borderRadius: 12, backgroundColor: 'white', marginRight: 10, borderWidth: 2, borderColor: 'transparent', shadowColor: '#000', shadowOpacity: 0.04, shadowRadius: 6, elevation: 2 },
  typeCardActive: { backgroundColor: THEME, borderColor: THEME },
  typeLabel: { fontSize: 13, fontWeight: '600', color: THEME },
  typeLabelActive: { color: 'white' },
  input: { backgroundColor: 'white', borderRadius: 12, paddingHorizontal: 16, paddingVertical: 14, fontSize: 15, marginHorizontal: 20, color: '#1C1C1E', shadowColor: '#000', shadowOpacity: 0.03, shadowRadius: 6, elevation: 1 },
  textArea: { minHeight: 120, paddingTop: 14 },
  rowContainer: { flexDirection: 'row' },
  generateBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, backgroundColor: THEME, marginHorizontal: 20, marginTop: 24, paddingVertical: 16, borderRadius: 14, shadowColor: THEME, shadowOpacity: 0.3, shadowRadius: 8, shadowOffset: { width: 0, height: 3 }, elevation: 4 },
  generateBtnText: { color: 'white', fontWeight: '700', fontSize: 16 },
  errorBox: { flexDirection: 'row', alignItems: 'center', gap: 8, marginHorizontal: 20, marginTop: 16, padding: 14, backgroundColor: '#FFEAEA', borderRadius: 12 },
  errorText: { fontSize: 14, color: '#FF3B30', flex: 1 },
  proposalBox: { marginHorizontal: 20, marginTop: 24, backgroundColor: 'white', borderRadius: 16, padding: 20, shadowColor: '#000', shadowOpacity: 0.06, shadowRadius: 10, elevation: 3 },
  proposalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 },
  proposalTitle: { fontSize: 18, fontWeight: '700', color: '#1C1C1E' },
  proposalActions: { flexDirection: 'row', gap: 10 },
  iconBtn: { width: 38, height: 38, borderRadius: 19, backgroundColor: THEME_LIGHT, alignItems: 'center', justifyContent: 'center' },
  proposalText: { fontSize: 14, color: '#444', lineHeight: 22 },
  pitchActionRow: { flexDirection: 'row', gap: 10, marginTop: 18, borderTopWidth: 1, borderTopColor: '#F0F0F0', paddingTop: 16 },
  pitchBtn: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingVertical: 12, borderRadius: 12, backgroundColor: THEME },
  pitchBtnText: { color: 'white', fontWeight: '700', fontSize: 13 },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'center', alignItems: 'center', padding: 24 },
  consentCard: { backgroundColor: 'white', borderRadius: 20, padding: 28, width: '100%', alignItems: 'center' },
  consentIcon: { width: 72, height: 72, borderRadius: 36, backgroundColor: THEME_LIGHT, alignItems: 'center', justifyContent: 'center', marginBottom: 16 },
  consentTitle: { fontSize: 20, fontWeight: '800', color: '#1C1C1E' },
  consentBody: { fontSize: 14, color: '#666', textAlign: 'center', marginTop: 12, lineHeight: 20 },
  consentButtons: { flexDirection: 'row', gap: 12, marginTop: 24 },
  consentDecline: { flex: 1, paddingVertical: 14, borderRadius: 12, backgroundColor: '#F5F5F5', alignItems: 'center' },
  consentDeclineText: { color: '#999', fontWeight: '600', fontSize: 15 },
  consentAccept: { flex: 1, paddingVertical: 14, borderRadius: 12, backgroundColor: THEME, alignItems: 'center' },
  consentAcceptText: { color: 'white', fontWeight: '700', fontSize: 15 },
  eulaLink: { marginTop: 16 },
  eulaLinkText: { color: THEME, fontSize: 13, fontWeight: '500' },
});
