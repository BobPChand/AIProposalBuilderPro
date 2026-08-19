import * as React from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, TextInput, ActivityIndicator, Alert, Modal, View as RNView } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { Audio } from 'expo-av';
import * as FileSystem from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { generateVoice, generatePitchQuestions, generatePitchFeedback, canGenerate, hasAIConsent, setAIConsent, saveAudioRecord } from '../services/ApiService';
import VideoCreator from '../components/VideoCreator';

const THEME = '#059669';
const THEME_LIGHT = '#D1FAE5';

const VOICES = [
  { label: 'Nova', value: 'nova', desc: 'Female, warm' },
  { label: 'Alloy', value: 'alloy', desc: 'Neutral' },
  { label: 'Echo', value: 'echo', desc: 'Male, calm' },
  { label: 'Fable', value: 'fable', desc: 'British, neutral' },
  { label: 'Onyx', value: 'onyx', desc: 'Male, deep' },
  { label: 'Shimmer', value: 'shimmer', desc: 'Female, bright' },
];

const TABS = [
  { key: 'narrate', label: 'Narrate', icon: 'mic' },
  { key: 'video', label: 'Video', icon: 'videocam' },
  { key: 'practice', label: 'Practice', icon: 'chatbubbles' },
];

export default function PitchScreen({ route, navigation }) {
  const [activeTab, setActiveTab] = React.useState(route.params?.mode === 'video' ? 'video' : 'narrate');
  const [proposalText, setProposalText] = React.useState(route.params?.proposalText || '');
  const [projectName, setProjectName] = React.useState(route.params?.projectName || '');
  const [proposalType, setProposalType] = React.useState(route.params?.proposalType || 'b2b_services');

  // Narration state
  const [selectedVoice, setSelectedVoice] = React.useState('nova');
  const [showVoicePicker, setShowVoicePicker] = React.useState(false);
  const [voiceLoading, setVoiceLoading] = React.useState(false);
  const [sound, setSound] = React.useState(null);
  const [isPlaying, setIsPlaying] = React.useState(false);
  const [audioData, setAudioData] = React.useState(null);
  const [narrationText, setNarrationText] = React.useState('');

  // Video state
  const [showVideoCreator, setShowVideoCreator] = React.useState(false);
  const [videoScenes, setVideoScenes] = React.useState([]);

  // Practice state
  const [questions, setQuestions] = React.useState([]);
  const [currentQuestionIdx, setCurrentQuestionIdx] = React.useState(0);
  const [userResponse, setUserResponse] = React.useState('');
  const [feedback, setFeedback] = React.useState('');
  const [questionsLoading, setQuestionsLoading] = React.useState(false);
  const [feedbackLoading, setFeedbackLoading] = React.useState(false);
  const [showConsent, setShowConsent] = React.useState(false);
  const [practiceCompleted, setPracticeCompleted] = React.useState(false);

  React.useEffect(() => {
    // Extract narration text from proposal
    if (proposalText) {
      setNarrationText(extractNarrationText(proposalText));
    }
  }, [proposalText]);

  React.useEffect(() => {
    return () => {
      if (sound) {
        sound.unloadAsync();
      }
    };
  }, [sound]);

  const extractNarrationText = (text) => {
    // Clean up proposal text for narration - remove markdown and excess formatting
    let clean = text
      .replace(/#{1,6}\s*/g, '')  // Remove headers
      .replace(/\*\*(.*?)\*\*/g, '$1')  // Remove bold
      .replace(/\*(.*?)\*/g, '$1')  // Remove italic
      .replace(/\[(.*?)\]\(.*?\)/g, '$1')  // Remove links
      .replace(/\n{3,}/g, '\n\n')  // Collapse multiple newlines
      .trim();
    return clean;
  };

  const getScenesForVideo = (text) => {
    // Extract key points from proposal for video slides
    const lines = text.split('\n').filter(l => l.trim());
    const scenes = [];

    // Try to find section headers or key points
    for (const line of lines) {
      const trimmed = line.trim();
      if (trimmed.length > 10 && trimmed.length < 200) {
        // Looks like a header or key point
        scenes.push(trimmed.replace(/[:#*\-]/g, '').trim());
      }
    }

    // Fallback: split by paragraphs if not enough scenes
    if (scenes.length < 3) {
      const paragraphs = text.split(/\n\n+/).filter(p => p.trim());
      for (const para of paragraphs) {
        const summary = para.replace(/[*#\[\]]/g, '').trim();
        if (summary.length > 10) {
          scenes.push(summary.slice(0, 150));
        }
      }
    }

    // Limit to 6-8 scenes
    return scenes.slice(0, 8);
  };

  // ============ NARRATION ============

  const handleNarrate = async () => {
    if (!narrationText.trim()) {
      Alert.alert('No text', 'Generate a proposal first or enter text to narrate.');
      return;
    }

    const consented = await hasAIConsent();
    if (!consented) {
      setShowConsent(true);
      return;
    }

    setShowVoicePicker(true);
  };

  const handleVoiceSelected = async (voice) => {
    setShowVoicePicker(false);
    setVoiceLoading(true);
    setAudioData(null);
    setIsPlaying(false);

    try {
      const result = await generateVoice(narrationText, voice);

      if (result.success && result.data?.audio) {
        const fileName = `pitch_voice_${Date.now()}.mp3`;
        const fileUri = `${FileSystem.cacheDirectory}${fileName}`;

        await FileSystem.writeAsStringAsync(fileUri, result.data.audio, {
          encoding: FileSystem.EncodingType.Base64,
        });

        setAudioData({
          fileUri,
          voice: result.data.voice,
          audioBase64: result.data.audio,
          duration: result.data.duration_estimate,
        });

        await saveAudioRecord({
          text: narrationText.slice(0, 100),
          voice: result.data.voice,
          fileUri,
          proposalType,
        });

        // Auto-play
        await playAudio(fileUri);
      } else {
        Alert.alert('Voice generation failed', result.error || 'Please try again.');
      }
    } catch (err) {
      Alert.alert('Error', err.message || 'Failed to generate voice.');
    } finally {
      setVoiceLoading(false);
    }
  };

  const playAudio = async (fileUri) => {
    try {
      if (sound) {
        await sound.unloadAsync();
      }

      await Audio.setAudioModeAsync({
        allowsRecordingIOS: false,
        playsInSilentModeIOS: true,
        shouldDuckAndroid: true,
        playThroughEarpieceAndroid: false,
      });

      const { sound: newSound } = await Audio.Sound.createAsync(
        { uri: fileUri },
        { shouldPlay: true }
      );

      setSound(newSound);
      setIsPlaying(true);

      newSound.setOnPlaybackStatusUpdate((status) => {
        if (status.didJustFinish) {
          setIsPlaying(false);
        }
      });
    } catch (err) {
      Alert.alert('Playback error', err.message);
    }
  };

  const togglePlayPause = async () => {
    if (!audioData) return;
    if (isPlaying && sound) {
      await sound.pauseAsync();
      setIsPlaying(false);
    } else if (sound) {
      await sound.playAsync();
      setIsPlaying(true);
    } else {
      await playAudio(audioData.fileUri);
    }
  };

  const stopAudio = async () => {
    if (sound) {
      await sound.stopAsync();
      await sound.unloadAsync();
      setSound(null);
      setIsPlaying(false);
    }
  };

  const shareAudio = async () => {
    if (!audioData) return;
    try {
      if (await Sharing.isAvailableAsync()) {
        await Sharing.shareAsync(audioData.fileUri, {
          mimeType: 'audio/mp3',
          dialogTitle: 'Share Pitch Narration',
        });
      } else {
        Alert.alert('Sharing not available', 'Cannot share audio on this device.');
      }
    } catch (err) {
      Alert.alert('Error', err.message);
    }
  };

  // ============ VIDEO ============

  const handleCreateVideo = async () => {
    if (!proposalText.trim()) {
      Alert.alert('No proposal', 'Generate a proposal first in the Create tab.');
      return;
    }

    if (!audioData?.audioBase64) {
      Alert.alert(
        'Narration required',
        'Generate a voice narration first to include audio in your pitch video.',
        [
          { text: 'Generate Voice', onPress: () => setActiveTab('narrate') },
          { text: 'Cancel', style: 'cancel' },
        ]
      );
      return;
    }

    const scenes = getScenesForVideo(proposalText);
    if (scenes.length < 2) {
      Alert.alert('Not enough content', 'Your proposal needs more content to create a video.');
      return;
    }

    setVideoScenes(scenes);
    setShowVideoCreator(true);
  };

  // ============ PRACTICE MODE ============

  const handleLoadQuestions = async () => {
    if (!proposalText.trim()) {
      Alert.alert('No proposal', 'Generate a proposal first to practice your pitch.');
      return;
    }

    const consented = await hasAIConsent();
    if (!consented) {
      setShowConsent(true);
      return;
    }

    setQuestionsLoading(true);
    setQuestions([]);
    setCurrentQuestionIdx(0);
    setFeedback('');
    setPracticeCompleted(false);

    const result = await generatePitchQuestions({
      proposal_text: proposalText,
      project_name: projectName,
      proposal_type: proposalType,
    });

    setQuestionsLoading(false);

    if (result.success && result.data?.questions) {
      setQuestions(result.data.questions);
    } else {
      Alert.alert('Failed to generate questions', result.error || 'Please try again.');
    }
  };

  const handleSubmitResponse = async () => {
    if (!userResponse.trim()) {
      Alert.alert('Enter a response', 'Type your answer to practice your pitch.');
      return;
    }

    setFeedbackLoading(true);
    setFeedback('');

    const currentQuestion = questions[currentQuestionIdx];

    const result = await generatePitchFeedback({
      proposal_text: proposalText,
      question: currentQuestion.question || currentQuestion,
      user_response: userResponse,
      proposal_type: proposalType,
    });

    setFeedbackLoading(false);

    if (result.success && result.data?.feedback) {
      setFeedback(result.data.feedback);
    } else {
      Alert.alert('Failed to get feedback', result.error || 'Please try again.');
    }
  };

  const handleNextQuestion = () => {
    if (currentQuestionIdx < questions.length - 1) {
      setCurrentQuestionIdx(currentQuestionIdx + 1);
      setUserResponse('');
      setFeedback('');
    } else {
      setPracticeCompleted(true);
    }
  };

  const handleConsentAccept = async () => {
    await setAIConsent(true);
    setShowConsent(false);
    // Re-trigger the action that needed consent
    if (activeTab === 'practice') {
      handleLoadQuestions();
    } else if (activeTab === 'narrate') {
      setShowVoicePicker(true);
    }
  };

  const handleConsentDecline = () => {
    setShowConsent(false);
    Alert.alert('Consent required', 'You must consent to AI data processing to use this feature.');
  };

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>Pitch Studio</Text>
        <Text style={styles.subtitle}>Narrate, create videos & practice</Text>
      </View>

      {/* Tab Bar */}
      <View style={styles.tabBar}>
        {TABS.map((tab) => (
          <TouchableOpacity
            key={tab.key}
            style={[styles.tabItem, activeTab === tab.key && styles.tabItemActive]}
            onPress={() => setActiveTab(tab.key)}
          >
            <Ionicons name={tab.icon} size={18} color={activeTab === tab.key ? 'white' : '#999'} />
            <Text style={[styles.tabLabel, activeTab === tab.key && styles.tabLabelActive]}>{tab.label}</Text>
          </TouchableOpacity>
        ))}
      </View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 40 }}>
        {/* Proposal preview summary */}
        {proposalText ? (
          <View style={styles.proposalPreview}>
            <Ionicons name="document-text" size={16} color={THEME} />
            <Text style={styles.previewText} numberOfLines={1}>{projectName || 'Current Proposal'}</Text>
          </View>
        ) : (
          <View style={styles.emptyProposal}>
            <Ionicons name="document-text-outline" size={48} color="#DDD" />
            <Text style={styles.emptyText}>No proposal loaded</Text>
            <TouchableOpacity
              style={styles.goCreateBtn}
              onPress={() => navigation.navigate('Create')}
            >
              <Text style={styles.goCreateBtnText}>Create a Proposal →</Text>
            </TouchableOpacity>
          </View>
        )}

        {/* ============ NARRATE TAB ============ */}
        {activeTab === 'narrate' && proposalText && (
          <View style={styles.tabContent}>
            <Text style={styles.sectionTitle}>AI Pitch Narration</Text>
            <Text style={styles.sectionDesc}>Have AI read your proposal aloud to practice your delivery.</Text>

            {/* Narration Text Preview */}
            <View style={styles.narrationBox}>
              <Text style={styles.narrationText} numberOfLines={5}>{narrationText}</Text>
            </View>

            {/* Narrate Button */}
            <TouchableOpacity style={styles.narrateBtn} onPress={handleNarrate} disabled={voiceLoading}>
              {voiceLoading ? (
                <ActivityIndicator color="white" />
              ) : (
                <>
                  <Ionicons name="mic" size={20} color="white" />
                  <Text style={styles.narrateBtnText}>Narrate Pitch</Text>
                </>
              )}
            </TouchableOpacity>

            {/* Audio Player */}
            {audioData && (
              <View style={styles.audioPlayer}>
                <View style={styles.audioHeader}>
                  <Ionicons name="volume-high" size={20} color={THEME} />
                  <Text style={styles.audioInfo}>{VOICES.find(v => v.value === audioData.voice)?.label || audioData.voice}</Text>
                </View>
                <View style={styles.audioControls}>
                  <TouchableOpacity style={styles.playBtn} onPress={togglePlayPause}>
                    <Ionicons name={isPlaying ? 'pause' : 'play'} size={28} color="white" />
                  </TouchableOpacity>
                  {isPlaying && (
                    <TouchableOpacity style={styles.stopBtn} onPress={stopAudio}>
                      <Ionicons name="stop" size={20} color={THEME} />
                    </TouchableOpacity>
                  )}
                  <TouchableOpacity style={styles.shareAudioBtn} onPress={shareAudio}>
                    <Ionicons name="share-outline" size={20} color={THEME} />
                    <Text style={styles.shareAudioText}>Share</Text>
                  </TouchableOpacity>
                </View>
                <Text style={styles.audioHint}>Use this narration in your Pitch Video →</Text>
              </View>
            )}
          </View>
        )}

        {/* ============ VIDEO TAB ============ */}
        {activeTab === 'video' && proposalText && (
          <View style={styles.tabContent}>
            <Text style={styles.sectionTitle}>Pitch Video Generator</Text>
            <Text style={styles.sectionDesc}>Create an MP4 video with animated text slides and voiceover.</Text>

            {/* Video Preview Info */}
            <View style={styles.videoInfoCard}>
              <View style={styles.videoInfoRow}>
                <Ionicons name="document-text" size={18} color={THEME} />
                <Text style={styles.videoInfoText}>{getScenesForVideo(proposalText).length} slides detected</Text>
              </View>
              <View style={styles.videoInfoRow}>
                <Ionicons name={audioData ? 'checkmark-circle' : 'close-circle'} size={18} color={audioData ? '#059669' : '#FF3B30'} />
                <Text style={styles.videoInfoText}>{audioData ? 'Voice narration ready' : 'No narration yet'}</Text>
              </View>
              <View style={styles.videoInfoRow}>
                <Ionicons name="film" size={18} color={THEME} />
                <Text style={styles.videoInfoText}>MP4 format, portrait 1080×1920</Text>
              </View>
            </View>

            {/* Create Video Button */}
            <TouchableOpacity style={styles.createVideoBtn} onPress={handleCreateVideo}>
              <Ionicons name="videocam" size={20} color="white" />
              <Text style={styles.createVideoBtnText}>Create Pitch Video</Text>
            </TouchableOpacity>

            {!audioData && (
              <TouchableOpacity
                style={styles.genVoiceFirstBtn}
                onPress={() => setActiveTab('narrate')}
              >
                <Ionicons name="mic" size={18} color={THEME} />
                <Text style={styles.genVoiceFirstText}>Generate narration first</Text>
              </TouchableOpacity>
            )}
          </View>
        )}

        {/* ============ PRACTICE TAB ============ */}
        {activeTab === 'practice' && proposalText && (
          <View style={styles.tabContent}>
            <Text style={styles.sectionTitle}>Pitch Practice Mode</Text>
            <Text style={styles.sectionDesc}>AI generates likely client questions. Practice your responses and get feedback.</Text>

            {!questionsLoading && questions.length === 0 && !practiceCompleted && (
              <TouchableOpacity style={styles.startPracticeBtn} onPress={handleLoadQuestions}>
                <Ionicons name="chatbubbles" size={20} color="white" />
                <Text style={styles.startPracticeBtnText}>Start Practice Session</Text>
              </TouchableOpacity>
            )}

            {questionsLoading && (
              <View style={styles.loadingBox}>
                <ActivityIndicator size="large" color={THEME} />
                <Text style={styles.loadingText}>Generating client questions...</Text>
              </View>
            )}

            {questions.length > 0 && !practiceCompleted && (
              <View style={styles.questionBox}>
                <View style={styles.questionHeader}>
                  <Text style={styles.questionCounter}>Question {currentQuestionIdx + 1} of {questions.length}</Text>
                  <View style={styles.questionDots}>
                    {questions.map((_, i) => (
                      <View key={i} style={[styles.dot, i <= currentQuestionIdx && styles.dotActive]} />
                    ))}
                  </View>
                </View>

                <View style={styles.questionCard}>
                  <Ionicons name="person-circle" size={32} color={THEME} />
                  <Text style={styles.questionText}>
                    {questions[currentQuestionIdx].question || questions[currentQuestionIdx]}
                  </Text>
                </View>

                <Text style={styles.responseLabel}>Your Response:</Text>
                <TextInput
                  style={styles.responseInput}
                  placeholder="Type your answer as you would say it to the client..."
                  value={userResponse}
                  onChangeText={setUserResponse}
                  multiline
                  numberOfLines={5}
                  textAlignVertical="top"
                />

                <TouchableOpacity
                  style={styles.submitResponseBtn}
                  onPress={handleSubmitResponse}
                  disabled={feedbackLoading}
                >
                  {feedbackLoading ? (
                    <ActivityIndicator color="white" />
                  ) : (
                    <>
                      <Ionicons name="bulb" size={18} color="white" />
                      <Text style={styles.submitResponseText}>Get AI Feedback</Text>
                    </>
                  )}
                </TouchableOpacity>

                {feedback ? (
                  <View style={styles.feedbackBox}>
                    <View style={styles.feedbackHeader}>
                      <Ionicons name="star" size={18} color="#F59E0B" />
                      <Text style={styles.feedbackTitle}>AI Feedback</Text>
                    </View>
                    <Text style={styles.feedbackText}>{feedback}</Text>
                    <TouchableOpacity style={styles.nextQuestionBtn} onPress={handleNextQuestion}>
                      <Text style={styles.nextQuestionText}>
                        {currentQuestionIdx < questions.length - 1 ? 'Next Question →' : 'Finish Practice →'}
                      </Text>
                    </TouchableOpacity>
                  </View>
                ) : null}
              </View>
            )}

            {practiceCompleted && (
              <View style={styles.completedBox}>
                <View style={styles.completedIcon}>
                  <Ionicons name="trophy" size={48} color="#F59E0B" />
                </View>
                <Text style={styles.completedTitle}>Practice Complete!</Text>
                <Text style={styles.completedDesc}>You've answered all {questions.length} questions. Keep practicing to improve your pitch.</Text>
                <TouchableOpacity
                  style={styles.practiceAgainBtn}
                  onPress={() => {
                    setQuestions([]);
                    setPracticeCompleted(false);
                    setCurrentQuestionIdx(0);
                  }}
                >
                  <Text style={styles.practiceAgainText}>Practice Again</Text>
                </TouchableOpacity>
              </View>
            )}
          </View>
        )}
      </ScrollView>

      {/* Voice Picker Modal */}
      <Modal visible={showVoicePicker} transparent animationType="fade" onRequestClose={() => setShowVoicePicker(false)}>
        <View style={styles.modalOverlay}>
          <View style={styles.voicePickerCard}>
            <Text style={styles.voicePickerTitle}>Choose AI Voice</Text>
            <ScrollView showsVerticalScrollIndicator={false}>
              {VOICES.map((voice) => (
                <TouchableOpacity
                  key={voice.value}
                  style={[styles.voiceOption, selectedVoice === voice.value && styles.voiceOptionActive]}
                  onPress={() => {
                    setSelectedVoice(voice.value);
                    handleVoiceSelected(voice.value);
                  }}
                >
                  <View style={styles.voiceIconWrap}>
                    <Ionicons name="mic" size={20} color={selectedVoice === voice.value ? 'white' : THEME} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.voiceOptionLabel, selectedVoice === voice.value && { color: 'white' }]}>{voice.label}</Text>
                    <Text style={[styles.voiceOptionDesc, selectedVoice === voice.value && { color: 'rgba(255,255,255,0.7)' }]}>{voice.desc}</Text>
                  </View>
                </TouchableOpacity>
              ))}
            </ScrollView>
            <TouchableOpacity style={styles.voicePickerClose} onPress={() => setShowVoicePicker(false)}>
              <Text style={styles.voicePickerCloseText}>Cancel</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* Consent Modal */}
      <Modal visible={showConsent} transparent animationType="fade" onRequestClose={() => setShowConsent(false)}>
        <View style={styles.modalOverlay}>
          <View style={styles.consentCard}>
            <View style={styles.consentIcon}>
              <Ionicons name="shield-checkmark" size={48} color={THEME} />
            </View>
            <Text style={styles.consentTitle}>AI Data Consent</Text>
            <Text style={styles.consentBody}>
              Your proposal and response data will be sent to our AI service for processing. We do not store your data permanently. Do you consent to this data processing?
            </Text>
            <View style={styles.consentButtons}>
              <TouchableOpacity style={styles.consentDecline} onPress={handleConsentDecline}>
                <Text style={styles.consentDeclineText}>Decline</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.consentAccept} onPress={handleConsentAccept}>
                <Text style={styles.consentAcceptText}>I Consent</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Video Creator Modal */}
      <VideoCreator
        visible={showVideoCreator}
        onClose={() => setShowVideoCreator(false)}
        scenes={videoScenes}
        audioBase64={audioData?.audioBase64}
        brandName={projectName}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#FAFAFA' },
  header: { paddingHorizontal: 20, paddingTop: 20, paddingBottom: 12 },
  title: { fontSize: 28, fontWeight: '800', color: '#1C1C1E' },
  subtitle: { fontSize: 15, color: '#999', marginTop: 4 },
  tabBar: { flexDirection: 'row', marginHorizontal: 20, marginBottom: 12, backgroundColor: 'white', borderRadius: 12, padding: 4, shadowColor: '#000', shadowOpacity: 0.04, shadowRadius: 6, elevation: 2 },
  tabItem: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingVertical: 10, borderRadius: 10 },
  tabItemActive: { backgroundColor: THEME },
  tabLabel: { fontSize: 13, fontWeight: '600', color: '#999' },
  tabLabelActive: { color: 'white' },
  proposalPreview: { flexDirection: 'row', alignItems: 'center', gap: 8, marginHorizontal: 20, marginBottom: 12, paddingVertical: 10, paddingHorizontal: 14, backgroundColor: THEME_LIGHT, borderRadius: 10 },
  previewText: { fontSize: 14, fontWeight: '600', color: THEME, flex: 1 },
  emptyProposal: { alignItems: 'center', paddingVertical: 40 },
  emptyText: { fontSize: 16, color: '#999', marginTop: 12 },
  goCreateBtn: { marginTop: 12, paddingVertical: 10, paddingHorizontal: 20, backgroundColor: THEME_LIGHT, borderRadius: 100 },
  goCreateBtnText: { color: THEME, fontWeight: '600', fontSize: 14 },
  tabContent: { paddingHorizontal: 20 },
  sectionTitle: { fontSize: 20, fontWeight: '800', color: '#1C1C1E' },
  sectionDesc: { fontSize: 14, color: '#999', marginTop: 4, marginBottom: 16 },
  // Narration
  narrationBox: { backgroundColor: 'white', borderRadius: 12, padding: 16, marginBottom: 16, shadowColor: '#000', shadowOpacity: 0.04, shadowRadius: 6, elevation: 2 },
  narrationText: { fontSize: 13, color: '#666', lineHeight: 20 },
  narrateBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, backgroundColor: THEME, paddingVertical: 16, borderRadius: 14, shadowColor: THEME, shadowOpacity: 0.3, shadowRadius: 8, shadowOffset: { width: 0, height: 3 }, elevation: 4 },
  narrateBtnText: { color: 'white', fontWeight: '700', fontSize: 16 },
  audioPlayer: { backgroundColor: 'white', borderRadius: 16, padding: 20, marginTop: 16, shadowColor: '#000', shadowOpacity: 0.06, shadowRadius: 10, elevation: 3 },
  audioHeader: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 14 },
  audioInfo: { fontSize: 15, fontWeight: '600', color: '#1C1C1E' },
  audioControls: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  playBtn: { width: 56, height: 56, borderRadius: 28, backgroundColor: THEME, alignItems: 'center', justifyContent: 'center' },
  stopBtn: { width: 44, height: 44, borderRadius: 22, backgroundColor: THEME_LIGHT, alignItems: 'center', justifyContent: 'center' },
  shareAudioBtn: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 16, paddingVertical: 12, borderRadius: 12, backgroundColor: THEME_LIGHT, marginLeft: 'auto' },
  shareAudioText: { color: THEME, fontWeight: '600', fontSize: 14 },
  audioHint: { fontSize: 12, color: '#999', marginTop: 14, textAlign: 'center' },
  // Video
  videoInfoCard: { backgroundColor: 'white', borderRadius: 14, padding: 16, marginBottom: 16, gap: 12, shadowColor: '#000', shadowOpacity: 0.04, shadowRadius: 6, elevation: 2 },
  videoInfoRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  videoInfoText: { fontSize: 14, color: '#555' },
  createVideoBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, backgroundColor: THEME, paddingVertical: 16, borderRadius: 14, shadowColor: THEME, shadowOpacity: 0.3, shadowRadius: 8, shadowOffset: { width: 0, height: 3 }, elevation: 4 },
  createVideoBtnText: { color: 'white', fontWeight: '700', fontSize: 16 },
  genVoiceFirstBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, marginTop: 12, paddingVertical: 12, borderRadius: 12, backgroundColor: THEME_LIGHT },
  genVoiceFirstText: { color: THEME, fontWeight: '600', fontSize: 14 },
  // Practice
  startPracticeBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, backgroundColor: THEME, paddingVertical: 16, borderRadius: 14 },
  startPracticeBtnText: { color: 'white', fontWeight: '700', fontSize: 16 },
  loadingBox: { alignItems: 'center', paddingVertical: 40 },
  loadingText: { fontSize: 14, color: '#999', marginTop: 12 },
  questionBox: {},
  questionHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 },
  questionCounter: { fontSize: 13, fontWeight: '600', color: '#999' },
  questionDots: { flexDirection: 'row', gap: 6 },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: '#E0E0E0' },
  dotActive: { backgroundColor: THEME },
  questionCard: { flexDirection: 'row', gap: 12, backgroundColor: 'white', borderRadius: 14, padding: 16, marginBottom: 16, shadowColor: '#000', shadowOpacity: 0.04, shadowRadius: 6, elevation: 2 },
  questionText: { fontSize: 15, fontWeight: '600', color: '#1C1C1E', flex: 1, lineHeight: 22 },
  responseLabel: { fontSize: 14, fontWeight: '600', color: '#555', marginBottom: 8 },
  responseInput: { backgroundColor: 'white', borderRadius: 12, paddingHorizontal: 16, paddingVertical: 14, fontSize: 14, minHeight: 120, paddingTop: 14, shadowColor: '#000', shadowOpacity: 0.04, shadowRadius: 6, elevation: 2, color: '#1C1C1E' },
  submitResponseBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, backgroundColor: THEME, paddingVertical: 14, borderRadius: 12, marginTop: 14 },
  submitResponseText: { color: 'white', fontWeight: '700', fontSize: 15 },
  feedbackBox: { backgroundColor: 'white', borderRadius: 14, padding: 18, marginTop: 16, borderWidth: 2, borderColor: THEME_LIGHT, shadowColor: '#000', shadowOpacity: 0.04, shadowRadius: 6, elevation: 2 },
  feedbackHeader: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 10 },
  feedbackTitle: { fontSize: 16, fontWeight: '700', color: '#1C1C1E' },
  feedbackText: { fontSize: 14, color: '#555', lineHeight: 22 },
  nextQuestionBtn: { marginTop: 14, paddingVertical: 12, backgroundColor: THEME_LIGHT, borderRadius: 10, alignItems: 'center' },
  nextQuestionText: { color: THEME, fontWeight: '700', fontSize: 14 },
  completedBox: { alignItems: 'center', paddingVertical: 40 },
  completedIcon: { width: 80, height: 80, borderRadius: 40, backgroundColor: '#FEF3C7', alignItems: 'center', justifyContent: 'center', marginBottom: 16 },
  completedTitle: { fontSize: 24, fontWeight: '800', color: '#1C1C1E' },
  completedDesc: { fontSize: 14, color: '#999', textAlign: 'center', marginTop: 8, lineHeight: 20 },
  practiceAgainBtn: { marginTop: 20, paddingVertical: 14, paddingHorizontal: 28, backgroundColor: THEME, borderRadius: 100 },
  practiceAgainText: { color: 'white', fontWeight: '700', fontSize: 15 },
  // Modals
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'center', alignItems: 'center', padding: 24 },
  voicePickerCard: { backgroundColor: 'white', borderRadius: 20, padding: 24, width: '100%', maxHeight: '80%' },
  voicePickerTitle: { fontSize: 20, fontWeight: '800', color: '#1C1C1E', marginBottom: 16, textAlign: 'center' },
  voiceOption: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 14, paddingHorizontal: 12, borderRadius: 12, marginBottom: 8, backgroundColor: '#F8F8F8' },
  voiceOptionActive: { backgroundColor: THEME },
  voiceIconWrap: { width: 40, height: 40, borderRadius: 20, backgroundColor: THEME_LIGHT, alignItems: 'center', justifyContent: 'center' },
  voiceOptionLabel: { fontSize: 16, fontWeight: '700', color: '#1C1C1E' },
  voiceOptionDesc: { fontSize: 12, color: '#999', marginTop: 2 },
  voicePickerClose: { marginTop: 12, paddingVertical: 12, alignItems: 'center' },
  voicePickerCloseText: { color: '#999', fontWeight: '600', fontSize: 15 },
  consentCard: { backgroundColor: 'white', borderRadius: 20, padding: 28, width: '100%', alignItems: 'center' },
  consentIcon: { width: 72, height: 72, borderRadius: 36, backgroundColor: THEME_LIGHT, alignItems: 'center', justifyContent: 'center', marginBottom: 16 },
  consentTitle: { fontSize: 20, fontWeight: '800', color: '#1C1C1E' },
  consentBody: { fontSize: 14, color: '#666', textAlign: 'center', marginTop: 12, lineHeight: 20 },
  consentButtons: { flexDirection: 'row', gap: 12, marginTop: 24 },
  consentDecline: { flex: 1, paddingVertical: 14, borderRadius: 12, backgroundColor: '#F5F5F5', alignItems: 'center' },
  consentDeclineText: { color: '#999', fontWeight: '600', fontSize: 15 },
  consentAccept: { flex: 1, paddingVertical: 14, borderRadius: 12, backgroundColor: THEME, alignItems: 'center' },
  consentAcceptText: { color: 'white', fontWeight: '700', fontSize: 15 },
});
