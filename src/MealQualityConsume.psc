Scriptname MealQualityConsume extends ActiveMagicEffect
{On the effect every food and drink item carries. Replaces the game's
ENV_PeriodicEffectScript, which always consumed the status potion.}

MealQualityQuest Property Manager Auto Const Mandatory
Potion Property StatusPotion Auto Const Mandatory
GlobalVariable Property Duration Auto Const Mandatory
bool Property IsFood = false Auto Const

Event OnEffectStart(ObjectReference akTarget, Actor akCaster, MagicEffect akBaseEffect, float afMagnitude, float afDuration)
	Actor target = akTarget as Actor
	if target == Game.GetPlayer() && Manager.IsRunning()
		Manager.Consume(target, StatusPotion, Duration.GetValue(), IsFood)
	elseif target
		target.EquipItem(StatusPotion, abSilent = true)
	endif
EndEvent
