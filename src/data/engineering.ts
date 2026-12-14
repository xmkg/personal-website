export const stages = [
  ['Direction', 'I set the goal', 'For terrain, I wanted a faster shader on the Celeron without making the world look tiled.'],
  ['Planning', 'The lead scopes the work', 'The lead defines acceptance criteria, checks for overlap and assigns a worker. I can reprioritize or stop tasks on the board.'],
  ['Workers', 'One task per worker', 'Workers build and test in parallel in separate Git worktrees. A worker can investigate a dead end and come back with measurements. It doesn’t have to manufacture a patch.'],
  ['Integration', 'Test the combined change', 'The lead tests the exact merge commit intended for main and investigates failures. Broader checks run after the merge.'],
  ['Review', 'I decide what to keep', 'I compare screenshots and measurements before merging, then try the build. A green test run can’t tell me whether a place still feels right.'],
];

export const tasks = [
  {
    id: 'T-0560', name: 'Make terrain blending cheaper', date: '01 Dec', link: '#terrain',
    times: [
      ['06:07', 'Assigned', 'Compare cheaper terrain shaders on identical N4000 scenes. Show me the edges.'],
      ['09:00', 'Waiting for me', 'Of four versions, straight edges win on speed. One neighbor preserves the irregular outline.'],
      ['10:03', 'Decision D-0304', 'Keep one neighbor. Remove the other paths, their tests and the switch. No new graphics setting.'],
      ['18:45', 'Merged', 'Shader checks, rendering tests and the combined build pass. The lead verifies the merge on main.'],
    ],
  },
  {
    id: 'B-0530', name: 'Reproduce the chat timing failure', date: '30 Nov', link: '#timing',
    times: [
      ['01:52', 'Waiting for capacity', 'Four heavy jobs running. The chat test fails under load but passes alone.'],
      ['02:28', 'Assigned', 'Replace wall-clock waits with controlled time. Check neighboring tests for the same assumption. Require 20 successful runs under stress.'],
      ['03:01', 'Handed over', '15 failures in 20 runs. With the new clock, all 20 pass.'],
      ['19:45', 'Merged', '8,816 tests pass. The board records both the worker commit and the merge on main.'],
    ],
  },
  {
    id: 'TASK-0988', name: 'Find the cost of graphics tests', date: '10 Dec', link: '#mesa',
    times: [
      ['01', 'Investigate', 'Window and graphics tests took 33 of 42 minutes. Profile the driver before changing the renderer.'],
      ['02', 'Diagnosis', 'The login test builds 173 pipelines. The driver keeps translating the same 26 shader stages.'],
      ['03', 'Change', 'Cache translated stages locally. Keep the stock driver available for comparison.'],
      ['04', 'Verified', 'Ran 60 tests with empty and warm caches and checked the rendered images against references.'],
    ],
  },
];

export const incidents = [
  ['Two workers fixed the same shadow', 'One worker investigated character poses, another the shadows at their feet. Both changed the same code. We discarded one branch. The lead now checks for overlap before assigning work.'],
  ['Three finished tasks never reached main', 'The board counted branches added mid-batch. The merge skipped them. Nobody noticed for two and a half hours. New branches now get their own queue entries, and the board checks the commit range on main.'],
  ['The merge succeeded without merging anything', 'One process reset a shared checkout while another was testing it. We tested main against itself. Both processes now take the same lock, merges use pinned commits and unchanged branches fail the check.'],
  ['The sun rays nobody could see', 'The pixel values changed. At normal size I couldn’t see a thing. The lead had forwarded the pictures without looking. Now both agents check the effect on and off before I review it.'],
  ['A guess became a diagnosis', 'A worker guessed the floating characters weren’t a code bug. The lead passed that on as a diagnosis. I now ask for a measurement. Until then, a guess stays a guess.'],
];

// Two builds, 7f6cb5789 and 32cc0547e. Times are in milliseconds.
export const scenes = [
  { name: 'Flyover', frame: [34.70, 31.28], cycles: [71.8, 68.9] },
  { name: 'Stationary', frame: [38.08, 32.07], cycles: [38.7, 37.4] },
  { name: '100 characters', frame: [43.50, 38.27], cycles: [78.9, 64.2] },
  { name: '200 characters', frame: [54.27, 47.41], cycles: [115.6, 96.4] },
];
