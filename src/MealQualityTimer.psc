Scriptname MealQualityTimer extends ActiveMagicEffect
{On the hidden effect that lasts as long as the Fed or Hydrated status, so the
quest can read how much time is left.}

MealQualityQuest Property Manager Auto Const Mandatory
bool Property IsFood = false Auto Const

Event OnEffectStart(ObjectReference akTarget, Actor akCaster, MagicEffect akBaseEffect, float afMagnitude, float afDuration)
	if akTarget == Game.GetPlayer()
		Manager.TimerStarted(self, IsFood)
	endif
EndEvent

Event OnEffectFinish(ObjectReference akTarget, Actor akCaster, MagicEffect akBaseEffect, float afMagnitude, float afDuration)
	Manager.TimerFinished(self, IsFood)
EndEvent
