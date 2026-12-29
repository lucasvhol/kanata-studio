/**
 * Starting points for the user's own kanata code. `recipes.test.ts` adds them to
 * the file that kanata's parser checks.
 */
export const EXAMPLES = [
  {
    id: 'override',
    code: `;; Alt + H, J, K, L are arrow keys, whatever the keys are set to.
(defoverrides
  (lalt h) (left)
  (lalt j) (down)
  (lalt k) (up)
  (lalt l) (rght)
)`,
  },
  {
    id: 'words',
    code: `;; 1. Give any key the kanata code  sldr
;; 2. Tap that key, then type  brb
(defvirtualkeys brb (macro b e spc r i g h t spc b a c k))
(defseq brb (b r b))`,
  },
  {
    id: 'template',
    code: `;; Use (t! double x) as the kanata code of any key to press x twice.
(deftemplate double (key) (macro $key 20 $key))`,
  },
] as const;
