import unittest
from hashlib import sha256
from causal_replay import input_at,score
class Causal(unittest.TestCase):
 def test_packets(self):
  p=b'original bytes';cut='2026-12-27T19:20:00Z';r=dict(source='test',immutableRef='commit/path',sha256=sha256(p).hexdigest(),kind='observation',validStart='2026-12-27T19:05:00Z',validEnd='2026-12-27T19:10:00Z',issuedAt='2026-12-27T19:11:00Z',availableAt='2026-12-27T19:12:00Z',availabilityEvidence='verified-publication')
  self.assertEqual(input_at(r,p,cut),'eligible')
  self.assertEqual(input_at({**r,'availableAt':'2026-12-27T19:21:00Z'},p,cut),'not-yet-available')
  self.assertEqual(input_at({**r,'availabilityEvidence':'generated-is-publication'},p,cut),'unproven-availability')
  self.assertEqual(input_at(r,b'altered',cut),'hash-mismatch')
  self.assertEqual(input_at({**r,'validEnd':'2026-12-27T19:30:00Z'},p,cut),'future-observation')
  self.assertEqual(input_at({**r,'kind':'forecast','validEnd':'2026-12-27T20:30:00Z'},p,cut),'eligible')
 def test_scores(self):
  common=dict(hazard='rain',level=2,region='fixture',regime='fixture',supportId='hour/station',predictionSupportId='hour/station',windowStart='2026-12-27T18:00:00Z',windowEnd='2026-12-27T19:00:00Z',predictionWindowStart='2026-12-27T18:00:00Z',predictionWindowEnd='2026-12-27T19:00:00Z',metricUnit='mm',predictionMetricUnit='mm',levelCriterion='at-or-above',predictionLevelCriterion='at-or-above',independentTruth=True,truthCoverageComplete=True,predictionEvidence='eligible')
  rows=[dict(common,caseId=str(i),truth=t,prediction=p) for i,(t,p) in enumerate([('positive','warning'),('negative','warning'),('positive','no-warning'),('negative','no-warning'),('ambiguous','warning'),('positive','risk'),('negative','no-warning')])]
  rows[-1]['truthCoverageComplete']=False
  x=next(iter(score(rows).values()));self.assertEqual(x['qualified'],4);self.assertEqual(x['declared'],7);self.assertEqual(x['POD'],.5);self.assertEqual(x['FAR'],.5);self.assertEqual(x['CSI'],1/3);self.assertEqual(x['pairCoverage'],4/7)
  self.assertEqual(x['ambiguous_truth'],1);self.assertEqual(x['missing_or_incompatible_prediction'],1);self.assertEqual(x['missing_or_nonindependent_truth'],1)
  with self.assertRaises(ValueError):score(rows+[rows[0]])
  for mismatch in ({'predictionMetricUnit':'mm/h'},{'predictionWindowEnd':'2026-12-27T18:05:00Z'},{'predictionLevelCriterion':'exact'}):
   a=next(iter(score([{**rows[0],**mismatch}]).values()));self.assertEqual(a['qualified'],0);self.assertIsNone(a['POD']);self.assertEqual(a['missing_or_incompatible_prediction'],1)
if __name__=='__main__':unittest.main()
