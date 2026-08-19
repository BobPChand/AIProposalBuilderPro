import * as React from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, Alert } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import * as Clipboard from 'expo-clipboard';
import { canGenerate, getRemainingFreeGenerations, isSubscribed, getSavedProposals } from '../services/ApiService';

const THEME = '#059669';
const THEME_LIGHT = '#D1FAE5';

export default function HomeScreen({ navigation }) {
  const [remaining, setRemaining] = React.useState(0);
  const [subscribed, setSubscribed] = React.useState(false);
  const [recentProposals, setRecentProposals] = React.useState([]);

  React.useEffect(() => {
    loadDashboard();
  }, []);

  React.useEffect(() => {
    const unsubscribe = navigation.addListener('focus', loadDashboard);
    return unsubscribe;
  }, [navigation]);

  const loadDashboard = async () => {
    const rem = await getRemainingFreeGenerations();
    const sub = await isSubscribed();
    const saved = await getSavedProposals();
    setRemaining(rem);
    setSubscribed(sub);
    setRecentProposals(saved.slice(0, 3));
  };

  const quickActions = [
    { icon: 'briefcase', label: 'B2B Proposal', color: '#059669', type: 'b2b_services' },
    { icon: 'person', label: 'Freelance Pitch', color: '#3B82F6', type: 'freelance_project' },
    { icon: 'trending-up', label: 'Sales Pitch', color: '#F59E0B', type: 'sales_pitch' },
    { icon: 'school', label: 'Grant Proposal', color: '#8B5CF6', type: 'grant' },
  ];

  const handleQuickAction = (action) => {
    navigation.navigate('Create', { presetType: action.type });
  };

  const copyToClipboard = async (text) => {
    await Clipboard.setStringAsync(text);
    Alert.alert('Copied!', 'Proposal excerpt copied to clipboard.');
  };

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView showsVerticalScrollIndicator={false}>
        <View style={styles.header}>
          <Text style={styles.greeting}>Welcome back 👋</Text>
          <Text style={styles.title}>Proposal AI</Text>
        </View>

        {/* Subscription Status Card */}
        <View style={[styles.card, styles.statusCard]}>
          <View style={styles.statusHeader}>
            <Ionicons name={subscribed ? 'checkmark-circle' : 'time'} size={24} color={subscribed ? '#059669' : THEME} />
            <Text style={styles.statusText}>
              {subscribed ? 'Pro Member' : 'Free Plan'}
            </Text>
          </View>
          <Text style={styles.statusSub}>
            {subscribed
              ? 'Unlimited proposals, pitch narration & video generation'
              : `${remaining === Infinity ? '∞' : remaining} free proposals remaining`}
          </Text>
          {!subscribed && (
            <TouchableOpacity
              style={styles.upgradeBtn}
              onPress={() => navigation.navigate('Upgrade')}
            >
              <Text style={styles.upgradeBtnText}>Upgrade to Pro →</Text>
            </TouchableOpacity>
          )}
        </View>

        {/* New Feature Banner */}
        <View style={styles.featureBanner}>
          <View style={styles.featureBadge}>
            <Text style={styles.featureBadgeText}>NEW v1.1</Text>
          </View>
          <View style={styles.featureContent}>
            <Text style={styles.featureTitle}>AI Pitch Narration & Video 🎬</Text>
            <Text style={styles.featureDesc}>Narrate your pitch with AI voices and create motion videos</Text>
          </View>
        </View>

        {/* Quick Actions */}
        <Text style={styles.sectionTitle}>Quick Create</Text>
        <View style={styles.quickGrid}>
          {quickActions.map((action, index) => (
            <TouchableOpacity
              key={index}
              style={styles.quickCard}
              onPress={() => handleQuickAction(action)}
            >
              <View style={[styles.quickIcon, { backgroundColor: action.color + '20' }]}>
                <Ionicons name={action.icon} size={28} color={action.color} />
              </View>
              <Text style={styles.quickLabel}>{action.label}</Text>
            </TouchableOpacity>
          ))}
        </View>

        {/* Practice Mode Banner */}
        <TouchableOpacity
          style={styles.practiceCard}
          onPress={() => navigation.navigate('Pitch')}
        >
          <View style={styles.practiceIconWrap}>
            <Ionicons name="mic" size={28} color="white" />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.practiceTitle}>Pitch Practice Mode</Text>
            <Text style={styles.practiceDesc}>Practice your pitch with AI-generated Q&A</Text>
          </View>
          <Ionicons name="chevron-forward" size={20} color="#999" />
        </TouchableOpacity>

        {/* Recent Proposals */}
        {recentProposals.length > 0 && (
          <>
            <Text style={styles.sectionTitle}>Recent Proposals</Text>
            {recentProposals.map((item, index) => (
              <TouchableOpacity
                key={index}
                style={styles.recentCard}
                onPress={() => copyToClipboard(item.proposalText?.slice(0, 200) || '')}
              >
                <View style={styles.recentHeader}>
                  <Text style={styles.recentType}>{item.proposalType}</Text>
                  <Text style={styles.recentDate}>{new Date(item.savedAt).toLocaleDateString()}</Text>
                </View>
                <Text style={styles.recentTitle} numberOfLines={1}>{item.projectName || 'Untitled'}</Text>
                <Text style={styles.recentContent} numberOfLines={3}>{item.proposalText}</Text>
              </TouchableOpacity>
            ))}
          </>
        )}

        <View style={{ height: 20 }} />
      </ScrollView>

      {/* Floating Create Button */}
      <TouchableOpacity
        style={styles.fab}
        onPress={() => navigation.navigate('Create')}
      >
        <Ionicons name="add" size={24} color="white" />
        <Text style={styles.fabText}>New Proposal</Text>
      </TouchableOpacity>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#FAFAFA' },
  header: { paddingHorizontal: 20, paddingTop: 20, paddingBottom: 10 },
  greeting: { fontSize: 14, color: '#999' },
  title: { fontSize: 28, fontWeight: '800', color: '#1C1C1E' },
  card: { marginHorizontal: 20, marginVertical: 8, backgroundColor: 'white', borderRadius: 16, padding: 20, shadowColor: '#000', shadowOpacity: 0.06, shadowRadius: 10, shadowOffset: { width: 0, height: 2 }, elevation: 3 },
  statusCard: { backgroundColor: THEME_LIGHT },
  statusHeader: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  statusText: { fontSize: 18, fontWeight: '700', color: '#1C1C1E' },
  statusSub: { fontSize: 14, color: '#666', marginTop: 6 },
  upgradeBtn: { marginTop: 12, backgroundColor: THEME, paddingVertical: 10, paddingHorizontal: 20, borderRadius: 100, alignSelf: 'flex-start' },
  upgradeBtnText: { color: 'white', fontWeight: '600', fontSize: 14 },
  featureBanner: { marginHorizontal: 20, marginTop: 8, flexDirection: 'row', alignItems: 'center', backgroundColor: '#1C1C1E', borderRadius: 16, padding: 16, gap: 12 },
  featureBadge: { backgroundColor: THEME, paddingHorizontal: 8, paddingVertical: 4, borderRadius: 6 },
  featureBadgeText: { color: 'white', fontSize: 10, fontWeight: '800' },
  featureContent: { flex: 1 },
  featureTitle: { fontSize: 15, fontWeight: '700', color: 'white' },
  featureDesc: { fontSize: 12, color: '#999', marginTop: 4 },
  sectionTitle: { fontSize: 18, fontWeight: '700', color: '#1C1C1E', marginTop: 24, marginBottom: 12, paddingHorizontal: 20 },
  quickGrid: { flexDirection: 'row', flexWrap: 'wrap', paddingHorizontal: 12 },
  quickCard: { width: '50%', padding: 8, alignItems: 'center' },
  quickIcon: { width: 56, height: 56, borderRadius: 16, justifyContent: 'center', alignItems: 'center' },
  quickLabel: { fontSize: 13, fontWeight: '600', color: '#333', marginTop: 8, textAlign: 'center' },
  practiceCard: { marginHorizontal: 20, marginTop: 12, flexDirection: 'row', alignItems: 'center', backgroundColor: 'white', borderRadius: 16, padding: 16, gap: 14, shadowColor: '#000', shadowOpacity: 0.04, shadowRadius: 8, elevation: 2 },
  practiceIconWrap: { width: 48, height: 48, borderRadius: 14, backgroundColor: THEME, alignItems: 'center', justifyContent: 'center' },
  practiceTitle: { fontSize: 16, fontWeight: '700', color: '#1C1C1E' },
  practiceDesc: { fontSize: 13, color: '#999', marginTop: 2 },
  recentCard: { marginHorizontal: 20, marginBottom: 10, backgroundColor: 'white', borderRadius: 14, padding: 16, shadowColor: '#000', shadowOpacity: 0.04, shadowRadius: 8, elevation: 2 },
  recentHeader: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 6 },
  recentType: { fontSize: 12, fontWeight: '600', color: THEME, textTransform: 'capitalize' },
  recentDate: { fontSize: 12, color: '#999' },
  recentTitle: { fontSize: 15, fontWeight: '700', color: '#333', marginBottom: 6 },
  recentContent: { fontSize: 14, color: '#555', lineHeight: 20 },
  fab: { position: 'absolute', bottom: 20, right: 20, backgroundColor: THEME, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 24, paddingVertical: 16, borderRadius: 100, shadowColor: THEME, shadowOpacity: 0.3, shadowRadius: 10, shadowOffset: { width: 0, height: 4 }, elevation: 5 },
  fabText: { color: 'white', fontWeight: '700', fontSize: 16, marginLeft: 8 },
});
