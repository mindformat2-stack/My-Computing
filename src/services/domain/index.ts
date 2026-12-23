import { dataService } from '../dataService';

/**
 * High-level bounded-context domain facades over the underlying store.
 * Lets UI features import concise, intent-revealing domain APIs rather than
 * coupling directly to a 5,600-line service class.
 */

export const authDomain = {
  authenticatePupil: dataService.authenticatePupil.bind(dataService),
  authenticateTeacher: dataService.authenticateTeacher.bind(dataService),
  updateTeacherPin: dataService.updateTeacherPin.bind(dataService),
};

export const assessmentDomain = {
  saveObjectiveRating: dataService.saveObjectiveRating.bind(dataService),
  toggleSilentHand: dataService.toggleSilentHand.bind(dataService),
  clearPupilSilentHands: dataService.clearPupilSilentHands.bind(dataService),
  saveLessonReflection: dataService.saveLessonReflection.bind(dataService),
  togglePupilLessonAbsent: dataService.togglePupilLessonAbsent.bind(dataService),
  recordGameScore: dataService.recordGameScore.bind(dataService),
  completeExceedingChallenge: dataService.completeExceedingChallenge.bind(dataService),
  recordSprintScore: dataService.recordSprintScore.bind(dataService),
  saveTeacherNote: dataService.saveTeacherNote.bind(dataService),
  savePracticalModeration: dataService.savePracticalModeration.bind(dataService),
  savePupilTermMark: dataService.savePupilTermMark.bind(dataService),
};

export const classroomDomain = {
  updateScheduleSettings: dataService.updateScheduleSettings.bind(dataService),
  setClassActiveLesson: dataService.setClassActiveLesson.bind(dataService),
  updateVirtualClassroom: dataService.updateVirtualClassroom.bind(dataService),
  submitVirtualPollResponse: dataService.submitVirtualPollResponse.bind(dataService),
  setVirtualPupilStatus: dataService.setVirtualPupilStatus.bind(dataService),
  saveClassLabSeating: dataService.saveClassLabSeating.bind(dataService),
  assignStudentToPc: dataService.assignStudentToPc.bind(dataService),
  autoFillClassLabSeating: dataService.autoFillClassLabSeating.bind(dataService),
  clearClassLabSeating: dataService.clearClassLabSeating.bind(dataService),
  setLabPcFault: dataService.setLabPcFault.bind(dataService),
  updateTeacherControls: dataService.updateTeacherControls.bind(dataService),
  getEffectiveControlsForClass: dataService.getEffectiveControlsForClass.bind(dataService),
  voteExitPoll: dataService.voteExitPoll.bind(dataService),
};

export const curriculumDomain = {
  saveUnit: dataService.saveUnit.bind(dataService),
  saveLesson: dataService.saveLesson.bind(dataService),
  deleteLesson: dataService.deleteLesson.bind(dataService),
  importUnitBundle: dataService.importUnitBundle.bind(dataService),
  setManualUnlockedWeek: dataService.setManualUnlockedWeek.bind(dataService),
  setWeekOverride: dataService.setWeekOverride.bind(dataService),
  reorderTermLessons: dataService.reorderTermLessons.bind(dataService),
  resetTermLessonOrder: dataService.resetTermLessonOrder.bind(dataService),
  assignTeachingAid: dataService.assignTeachingAid.bind(dataService),
  markAssignedAidOpened: dataService.markAssignedAidOpened.bind(dataService),
  markLessonStepCompleted: dataService.markLessonStepCompleted.bind(dataService),
  getLessonUnlockStatus: dataService.getLessonUnlockStatus.bind(dataService),
};

export const messagingDomain = {
  pushNotification: dataService.pushNotification.bind(dataService),
  sendStudentMessageToTeacher: dataService.sendStudentMessageToTeacher.bind(dataService),
  sendTeacherReplyToStudent: dataService.sendTeacherReplyToStudent.bind(dataService),
  markThreadReadByTeacher: dataService.markThreadReadByTeacher.bind(dataService),
  markThreadReadByStudent: dataService.markThreadReadByStudent.bind(dataService),
  markNotificationRead: dataService.markNotificationRead.bind(dataService),
  dismissNotification: dataService.dismissNotification.bind(dataService),
};

export const pastoralDomain = {
  recordBehaviourEntry: dataService.recordBehaviourEntry.bind(dataService),
  markBehaviourParentNotified: dataService.markBehaviourParentNotified.bind(dataService),
  saveLessonFeedback: dataService.saveLessonFeedback.bind(dataService),
  acknowledgeLessonFeedback: dataService.acknowledgeLessonFeedback.bind(dataService),
  submitPupilWorkSnapshot: dataService.submitPupilWorkSnapshot.bind(dataService),
  reviewPupilSubmission: dataService.reviewPupilSubmission.bind(dataService),
  recordLabObservation: dataService.recordLabObservation.bind(dataService),
  recordBugJournalEntry: dataService.recordBugJournalEntry.bind(dataService),
  markBugJournalFixed: dataService.markBugJournalFixed.bind(dataService),
};

export const cloudDomain = {
  connectGoogleCloudSync: dataService.connectGoogleCloudSync.bind(dataService),
  disconnectGoogleCloudSync: dataService.disconnectGoogleCloudSync.bind(dataService),
  syncLocalSnapshotToCloud: dataService.syncLocalSnapshotToCloud.bind(dataService),
  exportFullBackupJson: dataService.exportFullBackupJson.bind(dataService),
  importFullBackupJson: dataService.importFullBackupJson.bind(dataService),
  resetDemoData: dataService.resetDemoData.bind(dataService),
  runEndOfYearRollover: dataService.runEndOfYearRollover.bind(dataService),
};

export * from './storeHooks';
