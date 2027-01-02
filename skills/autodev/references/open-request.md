# Open requests: explore first

For a request that names a wish but not the result. Section numbers refer to `SKILL.md`.

A request is open when it names a wish but not the result: "improve the graphics", "make this part better", "a nicer 3D model". The sign is that two good people would build visibly different things from it. The quality is then decided by seeing what is weak and choosing a direction, so that step gets the best model. The building does not. This is for work judged by eye or taste: graphics, UI, 3D, sound, text. "Make it faster" or "clean up the code" is not open in this sense: measure or map first, and set a target.

1. **Explore.** You choose the scene, and a cheap worker takes the screenshots if there are none. Explore before the opening round when that round needs the result, otherwise right after it. Before any code, send one packet to the **explorer**: the most capable model available, even if it stands above your strong tier. Give it the user's words, the current state as screenshots or a running scene, the reference if there is one, the limits (speed, devices, existing style) and one scene or screen to judge by. It changes no product code. It returns, in at most 40 lines: the three to five weaknesses that matter most, two or three different directions with what each costs and risks, the one it recommends, a Shape for it that a cheaper worker can build from, and five yes-or-no points by which the finished picture will be judged.
2. **Choose.** Take the recommended direction, unless it breaks a limit, and note it under "Decided by me" with the others in one line each. If the opening round is still open and the directions differ in what the user gets, put them there as one question with the recommendation.
3. **Build** on the tier that the table gives, in one scene first. Work that cannot be specified in advance, such as a new shader or a sculpted model, may be built by the strong tier.
4. **Judge.** Send the before and after pictures with the five points to the explorer again, in a fresh and short packet. It names at most three defects. Have them fixed, let the explorer judge once more, then stop. What remains goes into the report.

That is two explorer packets for a request, three at most. Skip the exploration when the user gave an exact result or a reference that settles the direction, when the change is small, or when the direction is already in the project's documents.

## The explorer model

The explorer is not a fourth tier for daily work. It is the top model of the host's list, by the provider's own description, at high effort. If a worker type has a fixed model, override it for this launch, or use a general worker type on that model. Use the strong tier instead if the host offers nothing above it or does not say which model is the most capable, if the top model would cost money beyond the user's plan without a budget (with billing per token: if it costs more than the models already in use), if it cannot read the images the packet needs, or if the allowance it draws on is in the save or pause range of `limits.md`. Never stop or ask because of it, and name the model that explored in the report.
