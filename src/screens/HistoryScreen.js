import * as React from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Alert, FlatList } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import * as Clipboard from 'expo-clipboard';
import * as Sharing from 'expo-sharing';
import * as FileSystem from 'expo-file-system';
import { getSavedProposals, deleteSavedProposal } from '../services/ApiService';

const THEME = '#059669';
const THEME_LIGHT = '#D1FAE5';

const TYPE_LABELS = {
  b2b_services: 'B2B Services',
  freelance_project: 'Freelance Project',
  sales_pitch: 'Sales Pitch',
  grant: 'Grant Proposal',
};

export default function HistoryScreen({ navigation }) {
  const [proposals, setProposals] = React.useState([]);

  const loadProposals = async () => {
    const saved = await getSavedProposals();
    setProposals(saved);
  };

  React.useEffect(() => {
    loadProposals();
  }, []);

  React.useEffect(() => {
    const unsubscribe = navigation.addListener('focus', loadProposals);
    return unsubscribe;
  }, [navigation]);

  const handleCopy = async (text) => {
    await Clipboard.setStringAsync(text);
    Alert.alert('Copied!', 'Proposal copied to clipboard.');
  };

  const handleShare = async (text, name) => {
    try {
      const fileName = `proposal_${Date.now()}.txt`;
      const fileUri = `${FileSystem.cacheDirectory}${fileName}`;
      await FileSystem.writeAsStringAsync(fileUri, text, { encoding: FileSystem.EncodingType.UTF8 });
      if (await Sharing.isAvailableAsync()) {
        await Sharing.shareAsync(fileUri, { mimeType: 'text/plain', dialogTitle: name || 'Share Proposal' });
      }
    } catch (err) {
      Alert.alert('Error', err.message);
    }
  };

  const handleDelete = (id) => {
    Alert.alert(
      'Delete proposal?',
      'This cannot be undone.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            await deleteSavedProposal(id);
            loadProposals();
          },
        },
      ]
    );
  };

  const handlePitch = (item) => {
    navigation.navigate('Pitch', {
      proposalText: item.proposalText,
      projectName: item.projectName,
      proposalType: item.proposalType,
    });
  };

  const renderItem = ({ item }) => (
    <View style={styles.card}>
      <View style={styles.cardHeader}>
        <View style={styles.badgeRow}>
          <View style={styles.badge}>
            <Text style={styles.badgeText}>{TYPE_LABELS[item.proposalType] || item.proposalType}</Text>
          </View>
        </View>
        <Text style={styles.date}>{new Date(item.savedAt).toLocaleDateString()}</Text>
      </View>
      <Text style={styles.cardTitle} numberOfLines={1}>{item.projectName || 'Untitled Proposal'}</Text>
      {item.clientName ? (
        <Text style={styles.clientName}>Client: {item.clientName}{item.clientCompany ? ` (${item.clientCompany})` : ''}</Text>
      ) : null}
      <Text style={styles.content} numberOfLines={4}>{item.proposalText}</Text>
      <View style={styles.actions}>
        <TouchableOpacity style={styles.actionBtn} onPress={() => handleCopy(item.proposalText)}>
          <Ionicons name="copy-outline" size={18} color={THEME} />
          <Text style={styles.actionText}>Copy</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.actionBtn} onPress={() => handleShare(item.proposalText, item.projectName)}>
          <Ionicons name="share-outline" size={18} color={THEME} />
          <Text style={styles.actionText}>Share</Text>
        </TouchableOpacity>
        <TouchableOpacity style={[styles.actionBtn, styles.pitchAction]} onPress={() => handlePitch(item)}>
          <Ionicons name="mic" size={18} color="white" />
          <Text style={[styles.actionText, { color: 'white' }]}>Pitch</Text>
        </TouchableOpacity>
        <TouchableOpacity style={[styles.actionBtn, styles.deleteBtn]} onPress={() => handleDelete(item.id)}>
          <Ionicons name="trash-outline" size={18} color="#FF3B30" />
          <Text style={[styles.actionText, { color: '#FF3B30' }]}>Delete</Text>
        </TouchableOpacity>
      </View>
    </View>
  );

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>Proposals</Text>
        <Text style={styles.subtitle}>{proposals.length} saved {proposals.length === 1 ? 'proposal' : 'proposals'}</Text>
      </View>

      {proposals.length === 0 ? (
        <View style={styles.emptyState}>
          <Ionicons name="file-tray-outline" size={64} color="#DDD" />
          <Text style={styles.emptyText}>No proposals yet</Text>
          <Text style={styles.emptySub}>Generated proposals will appear here</Text>
          <TouchableOpacity
            style={styles.emptyCreateBtn}
            onPress={() => navigation.navigate('Create')}
          >
            <Text style={styles.emptyCreateBtnText}>Create a Proposal →</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <FlatList
          data={proposals}
          renderItem={renderItem}
          keyExtractor={(item) => item.id}
          contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 20 }}
          showsVerticalScrollIndicator={false}
          onRefresh={loadProposals}
          refreshing={false}
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#FAFAFA' },
  header: { paddingHorizontal: 20, paddingTop: 20, paddingBottom: 12 },
  title: { fontSize: 28, fontWeight: '800', color: '#1C1C1E' },
  subtitle: { fontSize: 14, color: '#999', marginTop: 4 },
  card: { backgroundColor: 'white', borderRadius: 16, padding: 16, marginBottom: 12, shadowColor: '#000', shadowOpacity: 0.04, shadowRadius: 8, elevation: 2 },
  cardHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 },
  badgeRow: { flexDirection: 'row', gap: 8 },
  badge: { backgroundColor: THEME_LIGHT, paddingHorizontal: 10, paddingVertical: 4, borderRadius: 100 },
  badgeText: { fontSize: 11, fontWeight: '600', color: THEME },
  date: { fontSize: 12, color: '#999' },
  cardTitle: { fontSize: 16, fontWeight: '700', color: '#333', marginBottom: 4 },
  clientName: { fontSize: 13, color: '#777', marginBottom: 8 },
  content: { fontSize: 14, color: '#555', lineHeight: 22 },
  actions: { flexDirection: 'row', gap: 8, marginTop: 14, flexWrap: 'wrap' },
  actionBtn: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 12, paddingVertical: 8, borderRadius: 100, backgroundColor: THEME_LIGHT },
  pitchAction: { backgroundColor: THEME },
  deleteBtn: { backgroundColor: '#FFEAEA' },
  actionText: { fontSize: 13, fontWeight: '600' },
  emptyState: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingBottom: 100 },
  emptyText: { fontSize: 18, fontWeight: '600', color: '#999', marginTop: 16 },
  emptySub: { fontSize: 14, color: '#CCC', marginTop: 4 },
  emptyCreateBtn: { marginTop: 16, paddingVertical: 10, paddingHorizontal: 20, backgroundColor: THEME_LIGHT, borderRadius: 100 },
  emptyCreateBtnText: { color: THEME, fontWeight: '600', fontSize: 14 },
});
