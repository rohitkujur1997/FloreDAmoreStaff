import { appearance } from '@/src/constants/appearance';
import {
  Image,
  StyleSheet,
  View,
} from "react-native";

import {
  useState,
} from "react";

import QRCode from "react-native-qrcode-svg";

import type {
  FlyerCoupon,
} from "../flyer.types";

import type {
  FlyerTemplate,
} from "../flyer-template.types";


interface Props {
  coupon: FlyerCoupon;

  template: FlyerTemplate;
}


export default function FlyerPreview({
  coupon,
  template,
}: Props) {
  const [
    width,
    setWidth,
  ] =
    useState(0);


  const aspectRatio =
    template.imageWidth /
    template.imageHeight;


  const height =
    width > 0
      ? width /
        aspectRatio
      : 0;


  const qrSize =
    width *
    template.qrPlacement
      .size;


  return (
    <View
      style={[
        styles.container,

        {
          aspectRatio,
        },
      ]}

      onLayout={(
        event
      ) => {
        setWidth(
          event.nativeEvent
            .layout.width
        );
      }}
    >
      <Image
        source={{
          uri:
            template.imageUri,
        }}

        resizeMode="stretch"

        style={
          styles.image
        }
      />


      {width > 0 &&
      height > 0 ? (
        <View
          style={[
            styles.qrContainer,

            {
              left:
                width *
                template
                  .qrPlacement.x,

              top:
                height *
                template
                  .qrPlacement.y,

              width:
                qrSize,

              height:
                qrSize,
            },
          ]}
        >
          <QRCode
            value={
              coupon.qrValue
            }

            size={
              qrSize *
              0.94
            }

            color={appearance.qrInk}

            backgroundColor={appearance.qrPaper}
          />
        </View>
      ) : null}
    </View>
  );
}


const styles =
  StyleSheet.create({
    container: {
      width: "100%", maxWidth: 340, alignSelf: "center",

      position:
        "relative",

      overflow:
        "hidden",

      backgroundColor:
        appearance.qrPaper,

      borderRadius: 5,

      borderWidth: 1,

      borderColor:
        appearance.accent,
    },


    image: {
      position:
        "absolute",

      width:
        "100%",

      height:
        "100%",
    },


    qrContainer: {
      position:
        "absolute",

      alignItems:
        "center",

      justifyContent:
        "center",

      backgroundColor:
        appearance.qrPaper,

      overflow:
        "hidden",
    },
  });